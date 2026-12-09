using CineRent.Domain.Entities;
using CineRent.Domain.Enums;
using CineRent.Domain.Services;

namespace CineRent.Tests.Domain;

[TestFixture]
public class RentalAccessPolicyTests
{
    private RentalAccessPolicy _policy = null!;
    private DateTimeOffset _now;

    [SetUp]
    public void Setup()
    {
        _policy = new RentalAccessPolicy();
        _now = new DateTimeOffset(2026, 12, 9, 15, 0, 0, TimeSpan.Zero);
    }

    [Test]
    public void EvaluateWatchAccess_NullEntitlements_ReturnsNoAccess()
    {
        var result = _policy.EvaluateWatchAccess(null, _now);

        Assert.That(result.HasAccess, Is.False);
        Assert.That(result.DenialCode, Is.EqualTo("NO_ACCESS"));
    }

    [Test]
    public void EvaluateWatchAccess_PermanentPurchase_GrantsAccessWithoutExpiry()
    {
        var entitlements = new[]
        {
            new RentalEntitlement { IsPermanent = true, GrantedAtUtc = _now.AddYears(-1) }
        };

        var result = _policy.EvaluateWatchAccess(entitlements, _now);

        Assert.That(result.HasAccess, Is.True);
        Assert.That(result.IsPermanent, Is.True);
        Assert.That(result.RemainingTime, Is.Null);
    }

    [Test]
    public void EvaluateWatchAccess_ActiveRental_GrantsAccessWithRemainingTime()
    {
        var entitlements = new[]
        {
            new RentalEntitlement { IsPermanent = false, GrantedAtUtc = _now.AddHours(-10), ExpiresAtUtc = _now.AddHours(38) }
        };

        var result = _policy.EvaluateWatchAccess(entitlements, _now);

        Assert.That(result.HasAccess, Is.True);
        Assert.That(result.IsPermanent, Is.False);
        Assert.That(result.RemainingTime, Is.EqualTo(TimeSpan.FromHours(38)));
    }

    [Test]
    public void EvaluateWatchAccess_ExactExpirationTimestamp_DeniesWithRentalExpired()
    {
        var entitlements = new[]
        {
            new RentalEntitlement { IsPermanent = false, GrantedAtUtc = _now.AddHours(-48), ExpiresAtUtc = _now }
        };

        var result = _policy.EvaluateWatchAccess(entitlements, _now);

        Assert.That(result.HasAccess, Is.False);
        Assert.That(result.DenialCode, Is.EqualTo("RENTAL_EXPIRED"));
    }

    [Test]
    public void CanAcquire_ActiveRental_RejectsDuplicateRentButAllowsUpgradeToPurchase()
    {
        var entitlements = new[]
        {
            new RentalEntitlement { IsPermanent = false, GrantedAtUtc = _now.AddHours(-5), ExpiresAtUtc = _now.AddHours(43) }
        };

        var rentCheck = _policy.CanAcquire(entitlements, AccessType.Rent, _now);
        var purchaseCheck = _policy.CanAcquire(entitlements, AccessType.Purchase, _now);

        Assert.That(rentCheck.CanProceed, Is.False);
        Assert.That(rentCheck.ConflictCode, Is.EqualTo("ALREADY_RENTED"));
        Assert.That(purchaseCheck.CanProceed, Is.True);
    }

    [Test]
    public void CanAcquire_AlreadyPurchased_RejectsBothRentAndPurchase()
    {
        var entitlements = new[]
        {
            new RentalEntitlement { IsPermanent = true, GrantedAtUtc = _now.AddDays(-2) }
        };

        Assert.That(_policy.CanAcquire(entitlements, AccessType.Rent, _now).CanProceed, Is.False);
        Assert.That(_policy.CanAcquire(entitlements, AccessType.Purchase, _now).CanProceed, Is.False);
    }
}
