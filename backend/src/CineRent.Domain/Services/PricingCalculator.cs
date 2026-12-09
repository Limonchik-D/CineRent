using CineRent.Domain.Entities;
using CineRent.Domain.Enums;

namespace CineRent.Domain.Services;

public sealed record PriceBreakdown(
    decimal SubtotalAmount,
    decimal DiscountAmount,
    decimal TotalAmount,
    bool PromoApplied,
    string? PromoRejectionReason);

public sealed class PricingCalculator
{
    public PriceBreakdown CalculateOrder(decimal basePrice, PromoCode? promo, DateTimeOffset utcNow)
    {
        if (basePrice < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(basePrice), "Базовая цена не может быть отрицательной.");
        }

        decimal roundedBase = Math.Round(basePrice, 2, MidpointRounding.AwayFromZero);

        if (promo is null)
        {
            return new PriceBreakdown(roundedBase, 0m, roundedBase, false, null);
        }

        string? rejection = ValidatePromoCode(promo, roundedBase, utcNow);
        if (rejection is not null)
        {
            return new PriceBreakdown(roundedBase, 0m, roundedBase, false, rejection);
        }

        decimal rawDiscount = promo.DiscountType switch
        {
            DiscountType.Percent => Math.Round(
                roundedBase * Math.Clamp(promo.DiscountValue, 0m, 100m) / 100m,
                2,
                MidpointRounding.AwayFromZero),
            DiscountType.Fixed => Math.Round(promo.DiscountValue, 2, MidpointRounding.AwayFromZero),
            _ => 0m
        };

        decimal discount = Math.Min(roundedBase, Math.Max(0m, rawDiscount));
        decimal total = Math.Max(0m, roundedBase - discount);

        return new PriceBreakdown(roundedBase, discount, total, true, null);
    }

    public static string? ValidatePromoCode(PromoCode promo, decimal subtotalAmount, DateTimeOffset utcNow)
    {
        if (!promo.IsActive)
        {
            return "Промокод деактивирован.";
        }

        if (utcNow < promo.ValidFromUtc)
        {
            return "Срок действия промокода ещё не начался.";
        }

        if (utcNow > promo.ValidUntilUtc)
        {
            return "Срок действия промокода истёк.";
        }

        if (promo.UsedCount >= promo.MaxUses)
        {
            return "Лимит использований промокода исчерпан.";
        }

        if (subtotalAmount < promo.MinOrderAmount)
        {
            return $"Минимальная сумма заказа для промокода: {promo.MinOrderAmount:0.00}.";
        }

        return null;
    }
}
