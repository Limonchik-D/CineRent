namespace CineRent.Domain.Enums;

public enum UserRole
{
    User = 0,
    Support = 1,
    Admin = 2
}

public enum AuthTokenType
{
    EmailVerify = 0,
    PasswordReset = 1,
    TwoFactor = 2,
    Refresh = 3
}

public enum CollectionType
{
    Editorial = 0,
    Watchlist = 1,
    Custom = 2
}

public enum DiscountType
{
    Percent = 0,
    Fixed = 1
}

public enum AccessType
{
    Rent = 0,
    Purchase = 1
}

public enum OrderStatus
{
    Pending = 0,
    Paid = 1,
    Failed = 2,
    Refunded = 3
}

public enum PaymentProvider
{
    DemoCard = 0,
    DemoWallet = 1
}

public enum TransactionStatus
{
    Succeeded = 0,
    Failed = 1,
    Refunded = 2
}

public enum ReviewStatus
{
    Published = 0,
    Hidden = 1,
    Deleted = 2
}

public enum ReportStatus
{
    Open = 0,
    ResolvedHidden = 1,
    Dismissed = 2
}

public enum NotificationType
{
    OrderPaid = 0,
    RentalExpiring = 1,
    NewMovie = 2,
    Promo = 3
}
