using System.ComponentModel.DataAnnotations;
using CineRent.Domain.Enums;

namespace CineRent.Application.DTOs;

public sealed record GenreDto(int Id, string Name, string Slug);

public sealed record MovieAccessDto(
    bool HasAccess,
    bool IsPermanent,
    DateTimeOffset? ExpiresAtUtc,
    int? RemainingMinutes,
    string? DenialCode);

public sealed record MovieListItemDto(
    Guid Id,
    string Title,
    string Slug,
    string Director,
    int ReleaseYear,
    int DurationMinutes,
    string AgeRating,
    string PosterUrl,
    decimal RentalPrice,
    decimal PurchasePrice,
    decimal AverageRating,
    int ReviewsCount,
    int ViewsCount,
    IReadOnlyList<GenreDto> Genres,
    int? TmdbId = null,
    string MediaType = "movie",
    string? BackdropUrl = null,
    DateOnly? ReleaseDate = null);

public sealed record MovieDetailDto(
    Guid Id,
    string Title,
    string Slug,
    string Description,
    string Director,
    IReadOnlyList<string> Actors,
    int ReleaseYear,
    int DurationMinutes,
    string AgeRating,
    string PosterUrl,
    string? TrailerUrl,
    decimal RentalPrice,
    decimal PurchasePrice,
    int RentalDurationHours,
    decimal AverageRating,
    int ReviewsCount,
    int ViewsCount,
    IReadOnlyList<GenreDto> Genres,
    MovieAccessDto? UserAccess,
    bool IsInWatchlist,
    IReadOnlyList<ReviewDto> Reviews,
    int? TmdbId = null,
    string? ImdbId = null,
    string MediaType = "movie",
    string? BackdropUrl = null,
    DateOnly? ReleaseDate = null,
    int? SeasonsCount = null);

public sealed record PlaybackSourceDto(
    Guid MovieId,
    string Title,
    string MediaType,
    int? TmdbId,
    string? ImdbId,
    int? SeasonsCount,
    int Season,
    int Episode,
    string? VidSrcUrl,
    string? SuperEmbedUrl,
    string LocalStreamUrl,
    bool HasAccess,
    bool IsPermanent,
    DateTimeOffset? ExpiresAtUtc,
    bool IsExternalDemo);

public sealed record TmdbSearchResultDto(
    int TmdbId,
    string MediaType,
    string Title,
    string? OriginalTitle,
    string Overview,
    int ReleaseYear,
    DateOnly? ReleaseDate,
    string? PosterUrl,
    string? BackdropUrl,
    decimal TmdbRating);

public sealed record TmdbMovieDetailsDto(
    int TmdbId,
    string? ImdbId,
    string MediaType,
    string Title,
    string Overview,
    string Director,
    IReadOnlyList<string> Actors,
    int ReleaseYear,
    DateOnly? ReleaseDate,
    int DurationMinutes,
    string AgeRating,
    string? PosterUrl,
    string? BackdropUrl,
    int? SeasonsCount,
    IReadOnlyList<string> GenreNames,
    decimal TmdbRating);

public sealed record MovieFilterQuery(
    string? Search,
    int[]? GenreIds,
    int? YearFrom,
    int? YearTo,
    decimal? MinRating,
    string? DurationBucket,
    string? CollectionType,
    string? SortBy,
    int Page = 1,
    int PageSize = 12);

public sealed record PagedResult<T>(
    IReadOnlyList<T> Items,
    int TotalCount,
    int Page,
    int PageSize);

public sealed record ReviewDto(
    Guid Id,
    Guid UserId,
    string AuthorName,
    int Rating,
    string Comment,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc);

public sealed record CreateReviewRequest(
    [Range(1, 10)] int Rating,
    [MaxLength(2000)] string Comment);

public sealed record ReportReviewRequest(
    [Required, MinLength(3), MaxLength(255)] string Reason);

public sealed record UpdateProgressRequest(
    [Range(0, 86400)] int PositionSeconds);

public sealed record WatchHistoryDto(
    Guid MovieId,
    string Title,
    string Slug,
    string PosterUrl,
    int DurationMinutes,
    int PositionSeconds,
    bool IsCompleted,
    DateTimeOffset LastWatchedAtUtc);

public sealed record CollectionDto(
    Guid Id,
    string Title,
    CollectionType Type,
    string? Description,
    IReadOnlyList<MovieListItemDto> Movies);

public sealed record CreateCollectionRequest(
    [Required, MinLength(2), MaxLength(150)] string Title,
    [MaxLength(500)] string? Description);

public sealed record NotificationDto(
    Guid Id,
    NotificationType Type,
    string Title,
    string Message,
    bool IsRead,
    DateTimeOffset CreatedAtUtc);
