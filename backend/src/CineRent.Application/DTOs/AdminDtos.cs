using System.ComponentModel.DataAnnotations;
using CineRent.Domain.Enums;

namespace CineRent.Application.DTOs;

public sealed record UpsertMovieRequest(
    [Required, MinLength(1), MaxLength(200)] string Title,
    [Required, MinLength(5)] string Description,
    [Required, MinLength(2), MaxLength(150)] string Director,
    IReadOnlyList<string> Actors,
    [Range(1895, 2100)] int ReleaseYear,
    [Range(1, 1000)] int DurationMinutes,
    [Required, MaxLength(10)] string AgeRating,
    [Required] string PosterUrl,
    string? TrailerUrl,
    [Required] string VideoAssetKey,
    [Range(0, 100000)] decimal RentalPrice,
    [Range(0, 100000)] decimal PurchasePrice,
    [Range(1, 720)] int RentalDurationHours,
    [Required, MinLength(1)] IReadOnlyList<int> GenreIds,
    bool IsPublished = true,
    int? TmdbId = null,
    string? ImdbId = null,
    string MediaType = "movie",
    string? BackdropUrl = null,
    DateOnly? ReleaseDate = null,
    int? SeasonsCount = null);

public sealed record PromoCodeDto(
    Guid Id,
    string Code,
    DiscountType DiscountType,
    decimal DiscountValue,
    decimal MinOrderAmount,
    int MaxUses,
    int UsedCount,
    DateTimeOffset ValidFromUtc,
    DateTimeOffset ValidUntilUtc,
    bool IsActive);

public sealed record CreatePromoCodeRequest(
    [Required, MinLength(3), MaxLength(50)] string Code,
    DiscountType DiscountType,
    [Range(0.01, 100000)] decimal DiscountValue,
    [Range(0, 100000)] decimal MinOrderAmount,
    [Range(1, 1000000)] int MaxUses,
    DateTimeOffset ValidFromUtc,
    DateTimeOffset ValidUntilUtc,
    bool IsActive = true);

public sealed record UpdatePromoCodeRequest(
    bool IsActive,
    [Range(1, 1000000)] int MaxUses,
    DateTimeOffset ValidUntilUtc);

public sealed record AdminReportComplaintDto(
    Guid ReportId,
    Guid ReviewId,
    string MovieTitle,
    string ReviewAuthor,
    int ReviewRating,
    string ReviewComment,
    ReviewStatus ReviewStatus,
    string ReporterEmail,
    string Reason,
    ReportStatus Status,
    DateTimeOffset CreatedAtUtc);

public sealed record ResolveComplaintRequest(bool HideReview);

public sealed record AdminUserDto(
    Guid Id,
    string Email,
    string DisplayName,
    UserRole Role,
    bool IsEmailVerified,
    bool TwoFactorEnabled,
    bool IsBlocked,
    DateTimeOffset CreatedAtUtc);

public sealed record UpdateUserAdminRequest(
    UserRole Role,
    bool IsBlocked);

public sealed record TopMovieRevenueDto(
    Guid MovieId,
    string Title,
    int RentalsCount,
    int PurchasesCount,
    int ViewsCount,
    decimal Revenue);

public sealed record DailyRevenueDto(
    string Date,
    int OrdersCount,
    decimal Revenue);

public sealed record AdminAnalyticsDto(
    DateTimeOffset FromUtc,
    DateTimeOffset ToUtc,
    decimal TotalRevenue,
    int TotalRentals,
    int TotalPurchases,
    int TotalUsers,
    int TotalViews,
    IReadOnlyList<TopMovieRevenueDto> TopMovies,
    IReadOnlyList<DailyRevenueDto> DailyBreakdown);
