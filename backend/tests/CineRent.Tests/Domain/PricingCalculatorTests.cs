using CineRent.Domain.Entities;
using CineRent.Domain.Enums;
using CineRent.Domain.Services;

namespace CineRent.Tests.Domain;

[TestFixture]
public class PricingCalculatorTests
{
    private PricingCalculator _calculator = null!;
    private DateTimeOffset _now;

    [SetUp]
    public void Setup()
    {
        _calculator = new PricingCalculator();
        _now = new DateTimeOffset(2026, 12, 9, 12, 0, 0, TimeSpan.Zero);
    }

    private PromoCode CreateValidPromo(DiscountType type = DiscountType.Percent, decimal value = 20m)
    {
        return new PromoCode
        {
            Code = "CINE20",
            DiscountType = type,
            DiscountValue = value,
            MinOrderAmount = 100m,
            MaxUses = 10,
            UsedCount = 2,
            ValidFromUtc = _now.AddDays(-5),
            ValidUntilUtc = _now.AddDays(5),
            IsActive = true
        };
    }

    [Test]
    public void CalculateOrder_NegativeBasePrice_ThrowsArgumentOutOfRange()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => _calculator.CalculateOrder(-1m, null, _now));
    }

    [Test]
    public void CalculateOrder_NoPromo_ReturnsFullPrice()
    {
        var result = _calculator.CalculateOrder(299.99m, null, _now);

        Assert.That(result.SubtotalAmount, Is.EqualTo(299.99m));
        Assert.That(result.DiscountAmount, Is.EqualTo(0m));
        Assert.That(result.TotalAmount, Is.EqualTo(299.99m));
        Assert.That(result.PromoApplied, Is.False);
    }

    [Test]
    public void CalculateOrder_ValidPercentPromo_AppliesRoundedDiscount()
    {
        var promo = CreateValidPromo(DiscountType.Percent, 15m);
        var result = _calculator.CalculateOrder(199m, promo, _now);

        Assert.That(result.PromoApplied, Is.True);
        Assert.That(result.DiscountAmount, Is.EqualTo(29.85m));
        Assert.That(result.TotalAmount, Is.EqualTo(169.15m));
    }

    [Test]
    public void CalculateOrder_FixedDiscountExceedingSubtotal_ClampsTotalToZero()
    {
        var promo = CreateValidPromo(DiscountType.Fixed, 500m);
        var result = _calculator.CalculateOrder(149m, promo, _now);

        Assert.That(result.PromoApplied, Is.True);
        Assert.That(result.DiscountAmount, Is.EqualTo(149m));
        Assert.That(result.TotalAmount, Is.EqualTo(0m));
    }

    [Test]
    public void CalculateOrder_InactivePromo_RejectsWithReason()
    {
        var promo = CreateValidPromo();
        promo.IsActive = false;

        var result = _calculator.CalculateOrder(200m, promo, _now);

        Assert.That(result.PromoApplied, Is.False);
        Assert.That(result.TotalAmount, Is.EqualTo(200m));
        Assert.That(result.PromoRejectionReason, Is.Not.Null.And.Not.Empty);
    }

    [Test]
    public void CalculateOrder_NotStartedPromo_RejectsWithReason()
    {
        var promo = CreateValidPromo();
        promo.ValidFromUtc = _now.AddHours(1);

        var result = _calculator.CalculateOrder(200m, promo, _now);

        Assert.That(result.PromoApplied, Is.False);
        Assert.That(result.PromoRejectionReason, Does.Contain("не начался"));
    }

    [Test]
    public void CalculateOrder_ExpiredPromo_RejectsWithReason()
    {
        var promo = CreateValidPromo();
        promo.ValidUntilUtc = _now.AddSeconds(-1);

        var result = _calculator.CalculateOrder(200m, promo, _now);

        Assert.That(result.PromoApplied, Is.False);
        Assert.That(result.PromoRejectionReason, Does.Contain("истёк"));
    }

    [Test]
    public void CalculateOrder_PromoUsageLimitReached_RejectsWithReason()
    {
        var promo = CreateValidPromo();
        promo.UsedCount = promo.MaxUses;

        var result = _calculator.CalculateOrder(200m, promo, _now);

        Assert.That(result.PromoApplied, Is.False);
        Assert.That(result.PromoRejectionReason, Does.Contain("Лимит"));
    }

    [Test]
    public void CalculateOrder_OrderBelowMinAmount_RejectsWithReason()
    {
        var promo = CreateValidPromo();
        promo.MinOrderAmount = 250m;

        var result = _calculator.CalculateOrder(200m, promo, _now);

        Assert.That(result.PromoApplied, Is.False);
        Assert.That(result.PromoRejectionReason, Does.Contain("Минимальная сумма"));
    }

    [Test]
    public void CalculateOrder_AtExactPromoEndTimestamp_StillValid()
    {
        var promo = CreateValidPromo(DiscountType.Fixed, 50m);
        promo.ValidUntilUtc = _now;

        var result = _calculator.CalculateOrder(200m, promo, _now);

        Assert.That(result.PromoApplied, Is.True);
        Assert.That(result.TotalAmount, Is.EqualTo(150m));
    }
}
