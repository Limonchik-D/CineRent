using CineRent.Domain.Entities;
using CineRent.Domain.Enums;

namespace CineRent.Domain.Services;

public sealed record AccessCheckResult(
    bool HasAccess,
    bool IsPermanent,
    DateTimeOffset? ExpiresAtUtc,
    TimeSpan? RemainingTime,
    string? DenialCode,
    string? DenialMessage);

public sealed record AcquisitionEligibility(
    bool CanProceed,
    string? ConflictCode,
    string? ConflictMessage);

public sealed class RentalAccessPolicy
{
    public AccessCheckResult EvaluateWatchAccess(
        IEnumerable<RentalEntitlement>? entitlements,
        DateTimeOffset utcNow)
    {
        if (entitlements is null)
        {
            return new AccessCheckResult(false, false, null, null, "NO_ACCESS", "Фильм не арендован и не куплен.");
        }

        var list = entitlements.ToList();
        var permanent = list.FirstOrDefault(e => e.IsPermanent);
        if (permanent is not null)
        {
            return new AccessCheckResult(true, true, null, null, null, null);
        }

        var activeRental = list
            .Where(e => !e.IsPermanent && e.ExpiresAtUtc.HasValue && e.ExpiresAtUtc.Value > utcNow)
            .OrderByDescending(e => e.ExpiresAtUtc!.Value)
            .FirstOrDefault();

        if (activeRental is not null)
        {
            var expiresAt = activeRental.ExpiresAtUtc!.Value;
            return new AccessCheckResult(true, false, expiresAt, expiresAt - utcNow, null, null);
        }

        bool hadExpiredRental = list.Any(e => !e.IsPermanent && e.ExpiresAtUtc.HasValue && e.ExpiresAtUtc.Value <= utcNow);
        if (hadExpiredRental)
        {
            return new AccessCheckResult(false, false, null, null, "RENTAL_EXPIRED", "Срок аренды фильма истёк.");
        }

        return new AccessCheckResult(false, false, null, null, "NO_ACCESS", "Фильм не арендован и не куплен.");
    }

    public AcquisitionEligibility CanAcquire(
        IEnumerable<RentalEntitlement>? existingEntitlements,
        AccessType requestedType,
        DateTimeOffset utcNow)
    {
        if (existingEntitlements is null)
        {
            return new AcquisitionEligibility(true, null, null);
        }

        var list = existingEntitlements.ToList();
        if (list.Any(e => e.IsPermanent))
        {
            return new AcquisitionEligibility(false, "ALREADY_PURCHASED", "Этот фильм уже куплен навсегда.");
        }

        bool hasActiveRental = list.Any(e => !e.IsPermanent && e.ExpiresAtUtc.HasValue && e.ExpiresAtUtc.Value > utcNow);
        if (requestedType == AccessType.Rent && hasActiveRental)
        {
            return new AcquisitionEligibility(false, "ALREADY_RENTED", "У вас уже есть активная аренда этого фильма.");
        }

        return new AcquisitionEligibility(true, null, null);
    }
}
