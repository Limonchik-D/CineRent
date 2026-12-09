using CineRent.Domain.Enums;

namespace CineRent.Domain.Entities;

public class User
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public UserRole Role { get; set; } = UserRole.User;
    public bool IsEmailVerified { get; set; }
    public bool TwoFactorEnabled { get; set; }
    public bool NotifyNewReleases { get; set; } = true;
    public bool NotifyPromos { get; set; } = true;
    public bool IsBlocked { get; set; }
    public int FailedLoginAttempts { get; set; }
    public DateTimeOffset? LockoutUntilUtc { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; } = DateTimeOffset.UtcNow;

    public ICollection<Order> Orders { get; set; } = new List<Order>();
    public ICollection<RentalEntitlement> Entitlements { get; set; } = new List<RentalEntitlement>();
    public ICollection<WatchHistoryItem> WatchHistory { get; set; } = new List<WatchHistoryItem>();
    public ICollection<Review> Reviews { get; set; } = new List<Review>();
    public ICollection<Collection> Collections { get; set; } = new List<Collection>();
    public ICollection<Notification> Notifications { get; set; } = new List<Notification>();
}

public class AuthToken
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public AuthTokenType Type { get; set; }
    public string TokenHash { get; set; } = string.Empty;
    public DateTimeOffset ExpiresAtUtc { get; set; }
    public DateTimeOffset? UsedAtUtc { get; set; }
    public int FailedAttempts { get; set; }

    public User? User { get; set; }
}
