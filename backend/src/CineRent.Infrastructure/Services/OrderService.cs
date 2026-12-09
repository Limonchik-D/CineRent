using CineRent.Application.DTOs;
using CineRent.Application.Interfaces;
using CineRent.Domain.Entities;
using CineRent.Domain.Enums;
using CineRent.Domain.Exceptions;
using CineRent.Domain.Services;
using CineRent.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace CineRent.Infrastructure.Services;

public sealed class OrderService : IOrderService
{
    private readonly AppDbContext _db;
    private readonly IPaymentGateway _paymentGateway;
    private readonly PricingCalculator _pricing = new();
    private readonly RentalAccessPolicy _accessPolicy = new();

    public OrderService(AppDbContext db, IPaymentGateway paymentGateway)
    {
        _db = db;
        _paymentGateway = paymentGateway;
    }

    public async Task<OrderPreviewResponse> PreviewOrderAsync(Guid userId, OrderPreviewRequest request, CancellationToken cancellationToken = default)
    {
        var movie = await _db.Movies.AsNoTracking().FirstOrDefaultAsync(m => m.Id == request.MovieId && m.IsPublished, cancellationToken)
            ?? throw new NotFoundException("Фильм не найден.", "MOVIE_NOT_FOUND");

        decimal basePrice = request.AccessType == AccessType.Rent ? movie.RentalPrice : movie.PurchasePrice;
        PromoCode? promo = null;
        string? missingCodeReason = null;

        if (!string.IsNullOrWhiteSpace(request.PromoCode))
        {
            string normalized = request.PromoCode.Trim().ToUpperInvariant();
            promo = await _db.PromoCodes.AsNoTracking().FirstOrDefaultAsync(p => p.Code == normalized, cancellationToken);
            if (promo is null)
            {
                missingCodeReason = "Промокод не найден.";
            }
        }

        if (missingCodeReason is not null)
        {
            return new OrderPreviewResponse(
                movie.Id,
                movie.Title,
                request.AccessType,
                basePrice,
                0m,
                basePrice,
                false,
                missingCodeReason);
        }

        var breakdown = _pricing.CalculateOrder(basePrice, promo, DateTimeOffset.UtcNow);
        return new OrderPreviewResponse(
            movie.Id,
            movie.Title,
            request.AccessType,
            breakdown.SubtotalAmount,
            breakdown.DiscountAmount,
            breakdown.TotalAmount,
            breakdown.PromoApplied,
            breakdown.PromoRejectionReason);
    }

    public async Task<CheckoutResponse> CheckoutAsync(Guid userId, CheckoutRequest request, CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, cancellationToken)
            ?? throw new NotFoundException("Пользователь не найден.", "USER_NOT_FOUND");

        if (!user.IsEmailVerified)
        {
            throw new ForbiddenException("Подтвердите email перед оформлением проката или покупки.", "EMAIL_NOT_VERIFIED");
        }

        var movie = await _db.Movies.FirstOrDefaultAsync(m => m.Id == request.MovieId && m.IsPublished, cancellationToken)
            ?? throw new NotFoundException("Фильм не найден.", "MOVIE_NOT_FOUND");

        var existingEntitlements = await _db.RentalEntitlements
            .AsNoTracking()
            .Where(e => e.UserId == userId && e.MovieId == movie.Id)
            .ToListAsync(cancellationToken);

        var eligibility = _accessPolicy.CanAcquire(existingEntitlements, request.AccessType, now);
        if (!eligibility.CanProceed)
        {
            throw new ConflictException(eligibility.ConflictMessage ?? "Доступ уже оформлен.", eligibility.ConflictCode ?? "CONFLICT");
        }

        PromoCode? promo = null;
        if (!string.IsNullOrWhiteSpace(request.PromoCode))
        {
            string code = request.PromoCode.Trim().ToUpperInvariant();
            promo = await _db.PromoCodes.AsNoTracking().FirstOrDefaultAsync(p => p.Code == code, cancellationToken)
                ?? throw new DomainException("Промокод не найден.", "PROMO_NOT_FOUND");
        }

        decimal basePrice = request.AccessType == AccessType.Rent ? movie.RentalPrice : movie.PurchasePrice;
        var breakdown = _pricing.CalculateOrder(basePrice, promo, now);

        if (promo is not null && !breakdown.PromoApplied)
        {
            throw new DomainException(breakdown.PromoRejectionReason ?? "Промокод неприменим.", "PROMO_REJECTED");
        }

        var order = new Order
        {
            UserId = userId,
            MovieId = movie.Id,
            AccessType = request.AccessType,
            PromoCodeId = breakdown.PromoApplied ? promo?.Id : null,
            SubtotalAmount = breakdown.SubtotalAmount,
            DiscountAmount = breakdown.DiscountAmount,
            TotalAmount = breakdown.TotalAmount,
            Status = OrderStatus.Pending,
            CreatedAtUtc = now
        };

        var gatewayResult = await _paymentGateway.ChargeAsync(
            new PaymentGatewayRequest(order.Id, order.TotalAmount, request.Provider, request.SimulatePaymentFailure),
            cancellationToken);

        await using var tx = await _db.Database.BeginTransactionAsync(cancellationToken);

        if (!gatewayResult.Succeeded)
        {
            order.Status = OrderStatus.Failed;
            _db.Orders.Add(order);
            _db.PaymentTransactions.Add(new PaymentTransaction
            {
                OrderId = order.Id,
                Provider = request.Provider,
                ExternalTxId = gatewayResult.ExternalTxId,
                Amount = order.TotalAmount,
                Status = TransactionStatus.Failed,
                FailureReason = gatewayResult.FailureReason,
                ProcessedAtUtc = now
            });

            await _db.SaveChangesAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);

            return new CheckoutResponse(
                order.Id,
                OrderStatus.Failed,
                null,
                order.TotalAmount,
                false,
                null,
                gatewayResult.FailureReason ?? "Оплата отклонена.");
        }

        if (promo is not null && breakdown.PromoApplied)
        {
            int updated = await _db.PromoCodes
                .Where(p => p.Id == promo.Id && p.UsedCount < p.MaxUses)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.UsedCount, p => p.UsedCount + 1), cancellationToken);

            if (updated == 0)
            {
                throw new ConflictException("Лимит использований промокода исчерпан.", "PROMO_LIMIT_REACHED");
            }
        }

        order.Status = OrderStatus.Paid;
        order.ReceiptNumber = $"REC-{now:yyyyMMdd}-{order.Id.ToString("N")[..6].ToUpperInvariant()}";

        bool isPermanent = request.AccessType == AccessType.Purchase;
        DateTimeOffset? expiresAt = isPermanent ? null : now.AddHours(movie.RentalDurationHours);

        _db.Orders.Add(order);
        _db.PaymentTransactions.Add(new PaymentTransaction
        {
            OrderId = order.Id,
            Provider = request.Provider,
            ExternalTxId = gatewayResult.ExternalTxId,
            Amount = order.TotalAmount,
            Status = TransactionStatus.Succeeded,
            ProcessedAtUtc = now
        });

        _db.RentalEntitlements.Add(new RentalEntitlement
        {
            UserId = userId,
            MovieId = movie.Id,
            OrderId = order.Id,
            IsPermanent = isPermanent,
            GrantedAtUtc = now,
            ExpiresAtUtc = expiresAt
        });

        _db.Notifications.Add(new Notification
        {
            UserId = userId,
            Type = NotificationType.OrderPaid,
            Title = isPermanent ? $"Куплен фильм «{movie.Title}»" : $"Арендован фильм «{movie.Title}»",
            Message = isPermanent
                ? $"Покупка успешно оплачена. Квитанция {order.ReceiptNumber}. Фильм доступен навсегда."
                : $"Аренда активна на {movie.RentalDurationHours} ч. Квитанция {order.ReceiptNumber}.",
            CreatedAtUtc = now
        });

        await _db.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        return new CheckoutResponse(
            order.Id,
            OrderStatus.Paid,
            order.ReceiptNumber,
            order.TotalAmount,
            isPermanent,
            expiresAt,
            "Оплата прошла успешно. Доступ к фильму открыт.");
    }

    public async Task<IReadOnlyList<OrderDto>> GetMyOrdersAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var orders = await _db.Orders
            .AsNoTracking()
            .Include(o => o.Movie)
            .Where(o => o.UserId == userId)
            .OrderByDescending(o => o.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var entitlements = await _db.RentalEntitlements
            .AsNoTracking()
            .Where(e => e.UserId == userId)
            .ToDictionaryAsync(e => e.OrderId, e => e.ExpiresAtUtc, cancellationToken);

        return orders.Select(o => new OrderDto(
            o.Id,
            o.MovieId,
            o.Movie?.Title ?? "Фильм",
            o.Movie?.Slug ?? string.Empty,
            o.AccessType,
            o.SubtotalAmount,
            o.DiscountAmount,
            o.TotalAmount,
            o.Status,
            o.ReceiptNumber,
            o.CreatedAtUtc,
            entitlements.GetValueOrDefault(o.Id))).ToList();
    }

    public async Task<ReceiptDto> GetReceiptAsync(Guid userId, Guid orderId, CancellationToken cancellationToken = default)
    {
        var order = await _db.Orders
            .AsNoTracking()
            .Include(o => o.User)
            .Include(o => o.Movie)
            .Include(o => o.PaymentTransaction)
            .FirstOrDefaultAsync(o => o.Id == orderId && o.UserId == userId, cancellationToken)
            ?? throw new NotFoundException("Заказ не найден.", "ORDER_NOT_FOUND");

        if (order.Status != OrderStatus.Paid || order.PaymentTransaction is null || string.IsNullOrEmpty(order.ReceiptNumber))
        {
            throw new DomainException("Квитанция формируется только для оплаченных заказов.", "RECEIPT_UNAVAILABLE");
        }

        return new ReceiptDto(
            order.ReceiptNumber,
            order.Id,
            order.User?.Email ?? string.Empty,
            order.User?.DisplayName ?? string.Empty,
            order.Movie?.Title ?? string.Empty,
            order.AccessType,
            order.PaymentTransaction.Provider,
            order.PaymentTransaction.ExternalTxId,
            order.SubtotalAmount,
            order.DiscountAmount,
            order.TotalAmount,
            order.PaymentTransaction.ProcessedAtUtc);
    }
}
