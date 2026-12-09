using CineRent.Domain.Enums;
using CineRent.Domain.Exceptions;

namespace CineRent.Domain.Entities;

public class PromoCode
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Code { get; set; } = string.Empty;
    public DiscountType DiscountType { get; set; }
    public decimal DiscountValue { get; set; }
    public decimal MinOrderAmount { get; set; }
    public int MaxUses { get; set; }
    public int UsedCount { get; set; }
    public DateTimeOffset ValidFromUtc { get; set; }
    public DateTimeOffset ValidUntilUtc { get; set; }
    public bool IsActive { get; set; } = true;

    public void ValidateInvariants()
    {
        if (string.IsNullOrWhiteSpace(Code))
        {
            throw new DomainException("Код промокода обязателен.", "INVALID_PROMO_CODE");
        }

        if (DiscountValue <= 0)
        {
            throw new DomainException("Величина скидки должна быть больше 0.", "INVALID_DISCOUNT");
        }

        if (DiscountType == DiscountType.Percent && DiscountValue > 100)
        {
            throw new DomainException("Процентная скидка не может превышать 100%.", "INVALID_DISCOUNT_PERCENT");
        }

        if (MinOrderAmount < 0 || MaxUses <= 0)
        {
            throw new DomainException("Минимальная сумма и лимит использований заданы неверно.", "INVALID_PROMO_LIMITS");
        }

        if (ValidUntilUtc <= ValidFromUtc)
        {
            throw new DomainException("Дата окончания промокода должна быть позже даты начала.", "INVALID_PROMO_DATES");
        }
    }
}

public class Order
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public Guid MovieId { get; set; }
    public AccessType AccessType { get; set; }
    public Guid? PromoCodeId { get; set; }
    public decimal SubtotalAmount { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal TotalAmount { get; set; }
    public OrderStatus Status { get; set; } = OrderStatus.Pending;
    public string? ReceiptNumber { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; } = DateTimeOffset.UtcNow;

    public User? User { get; set; }
    public Movie? Movie { get; set; }
    public PromoCode? PromoCode { get; set; }
    public PaymentTransaction? PaymentTransaction { get; set; }
}

public class PaymentTransaction
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid OrderId { get; set; }
    public PaymentProvider Provider { get; set; }
    public string ExternalTxId { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public TransactionStatus Status { get; set; }
    public string? FailureReason { get; set; }
    public DateTimeOffset ProcessedAtUtc { get; set; } = DateTimeOffset.UtcNow;

    public Order? Order { get; set; }
}

public class RentalEntitlement
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public Guid MovieId { get; set; }
    public Guid OrderId { get; set; }
    public bool IsPermanent { get; set; }
    public DateTimeOffset GrantedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? ExpiresAtUtc { get; set; }

    public User? User { get; set; }
    public Movie? Movie { get; set; }
    public Order? Order { get; set; }
}
