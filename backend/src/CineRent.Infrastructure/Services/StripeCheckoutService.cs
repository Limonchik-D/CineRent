using CineRent.Application.DTOs;
using CineRent.Application.Interfaces;
using CineRent.Domain.Entities;
using CineRent.Domain.Enums;
using CineRent.Domain.Exceptions;
using CineRent.Domain.Services;
using CineRent.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Stripe;
using Stripe.Checkout;

namespace CineRent.Infrastructure.Services;

public sealed class StripeCheckoutService : IStripeCheckoutService
{
    private readonly AppDbContext _db;
    private readonly IConfiguration _config;
    private readonly PricingCalculator _pricing = new();
    private readonly RentalAccessPolicy _accessPolicy = new();

    public StripeCheckoutService(AppDbContext db, IConfiguration config)
    {
        _db = db;
        _config = config;
    }

    private string? SecretKey => _config["Stripe:SecretKey"]?.Trim();
    private string? WebhookSecret => _config["Stripe:WebhookSecret"]?.Trim();

    public bool IsConfigured => !string.IsNullOrWhiteSpace(SecretKey);

    public async Task<StripeCheckoutSessionResponse> CreateCheckoutSessionAsync(
        Guid userId,
        CheckoutRequest request,
        string successUrl,
        string cancelUrl,
        CancellationToken cancellationToken = default)
    {
        if (!IsConfigured)
        {
            throw new DomainException("Stripe не настроен на сервере. Используйте демо-оплату.", "STRIPE_NOT_CONFIGURED");
        }

        var now = DateTimeOffset.UtcNow;
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, cancellationToken)
            ?? throw new NotFoundException("Пользователь не найден.", "USER_NOT_FOUND");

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
        _db.Orders.Add(order);
        await _db.SaveChangesAsync(cancellationToken);

        var client = new StripeClient(SecretKey);
        var sessionService = new SessionService(client);
        var options = new SessionCreateOptions
        {
            Mode = "payment",
            CustomerEmail = user.Email,
            SuccessUrl = successUrl,
            CancelUrl = cancelUrl,
            Metadata = new Dictionary<string, string>
            {
                ["orderId"] = order.Id.ToString(),
                ["userId"] = userId.ToString(),
                ["movieId"] = movie.Id.ToString(),
                ["accessType"] = request.AccessType.ToString()
            },
            LineItems =
            [
                new SessionLineItemOptions
                {
                    Quantity = 1,
                    PriceData = new SessionLineItemPriceDataOptions
                    {
                        Currency = _config["Stripe:Currency"]?.Trim() ?? "rub",
                        UnitAmount = (long)Math.Round(order.TotalAmount * 100m),
                        ProductData = new SessionLineItemPriceDataProductDataOptions
                        {
                            Name = request.AccessType == AccessType.Rent
                                ? $"Аренда (48 ч): {movie.Title}"
                                : $"Покупка навсегда: {movie.Title}"
                        }
                    }
                }
            ]
        };

        var session = await sessionService.CreateAsync(options, cancellationToken: cancellationToken);
        return new StripeCheckoutSessionResponse(session.Id, session.Url ?? successUrl, order.Id);
    }

    public async Task HandleWebhookAsync(string payloadJson, string stripeSignatureHeader, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(WebhookSecret))
        {
            throw new DomainException("Stripe WebhookSecret не настроен.", "STRIPE_WEBHOOK_SECRET_MISSING");
        }

        Event stripeEvent;
        try
        {
            stripeEvent = EventUtility.ConstructEvent(payloadJson, stripeSignatureHeader, WebhookSecret);
        }
        catch (StripeException ex)
        {
            throw new DomainException($"Некорректная подпись webhook Stripe: {ex.Message}", "STRIPE_INVALID_SIGNATURE");
        }

        if (!string.Equals(stripeEvent.Type, EventTypes.CheckoutSessionCompleted, StringComparison.Ordinal))
        {
            return;
        }

        if (stripeEvent.Data.Object is not Session session ||
            !session.Metadata.TryGetValue("orderId", out string? orderIdStr) ||
            !Guid.TryParse(orderIdStr, out Guid orderId))
        {
            return;
        }

        string externalTxId = session.PaymentIntentId ?? session.Id;

        await using var tx = await _db.Database.BeginTransactionAsync(cancellationToken);

        // Idempotency guard: if this Stripe event/transaction was already processed, skip silently.
        bool alreadyProcessed = await _db.PaymentTransactions
            .AnyAsync(pt => pt.ExternalTxId == externalTxId && pt.Status == TransactionStatus.Succeeded, cancellationToken);
        if (alreadyProcessed)
        {
            return;
        }

        var order = await _db.Orders
            .Include(o => o.Movie)
            .FirstOrDefaultAsync(o => o.Id == orderId, cancellationToken);
        if (order is null || order.Status == OrderStatus.Paid || order.Movie is null)
        {
            return;
        }

        var now = DateTimeOffset.UtcNow;
        if (order.PromoCodeId.HasValue)
        {
            await _db.PromoCodes
                .Where(p => p.Id == order.PromoCodeId.Value && p.UsedCount < p.MaxUses)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.UsedCount, p => p.UsedCount + 1), cancellationToken);
        }

        order.Status = OrderStatus.Paid;
        order.ReceiptNumber ??= $"REC-{now:yyyyMMdd}-{order.Id.ToString("N")[..6].ToUpperInvariant()}";

        bool isPermanent = order.AccessType == AccessType.Purchase;
        DateTimeOffset? expiresAt = isPermanent ? null : now.AddHours(order.Movie.RentalDurationHours);

        _db.PaymentTransactions.Add(new PaymentTransaction
        {
            OrderId = order.Id,
            Provider = PaymentProvider.DemoCard,
            ExternalTxId = externalTxId,
            Amount = order.TotalAmount,
            Status = TransactionStatus.Succeeded,
            ProcessedAtUtc = now
        });

        _db.RentalEntitlements.Add(new RentalEntitlement
        {
            UserId = order.UserId,
            MovieId = order.MovieId,
            OrderId = order.Id,
            IsPermanent = isPermanent,
            GrantedAtUtc = now,
            ExpiresAtUtc = expiresAt
        });

        _db.Notifications.Add(new Notification
        {
            UserId = order.UserId,
            Type = NotificationType.OrderPaid,
            Title = isPermanent ? $"Куплен фильм «{order.Movie.Title}»" : $"Арендован фильм «{order.Movie.Title}»",
            Message = $"Stripe (Test) оплата подтверждена. Квитанция {order.ReceiptNumber}.",
            CreatedAtUtc = now
        });

        await _db.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);
    }
}
