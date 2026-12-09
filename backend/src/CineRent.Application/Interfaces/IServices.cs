using CineRent.Application.DTOs;
using CineRent.Domain.Entities;
using CineRent.Domain.Enums;

namespace CineRent.Application.Interfaces;

public interface IPasswordHasher
{
    string Hash(string password);
    bool Verify(string password, string hash);
}

public interface ITokenService
{
    string GenerateAccessToken(User user);
    string GenerateSecureRandomToken();
    string GenerateSixDigitCode();
    string HashToken(string rawToken);
}

public sealed record PaymentGatewayRequest(
    Guid OrderId,
    decimal Amount,
    PaymentProvider Provider,
    bool SimulateFailure);

public sealed record PaymentGatewayResult(
    bool Succeeded,
    string ExternalTxId,
    string? FailureReason);

public interface IPaymentGateway
{
    Task<PaymentGatewayResult> ChargeAsync(PaymentGatewayRequest request, CancellationToken cancellationToken = default);
}

public interface IMediaStorage
{
    string? ResolveVideoPhysicalPath(string videoAssetKey);
}

public interface IPosterLookupService
{
    Task<string?> FindPosterUrlAsync(string movieTitle, CancellationToken cancellationToken = default);
}

public interface ITmdbService
{
    Task<IReadOnlyList<TmdbSearchResultDto>> SearchAsync(string query, CancellationToken cancellationToken = default);
    Task<TmdbMovieDetailsDto?> GetDetailsAsync(int tmdbId, string mediaType = "movie", CancellationToken cancellationToken = default);
    Task<IReadOnlyList<TmdbSearchResultDto>> GetUpcomingAsync(CancellationToken cancellationToken = default);
    Task<string?> CachePosterLocallyAsync(int tmdbId, string remotePosterUrl, CancellationToken cancellationToken = default);
}

public interface IAuthService
{
    Task<RegisterResponse> RegisterAsync(RegisterRequest request, CancellationToken cancellationToken = default);
    Task VerifyEmailAsync(VerifyEmailRequest request, CancellationToken cancellationToken = default);
    Task<LoginResponse> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default);
    Task<LoginResponse> VerifyTwoFactorAsync(VerifyTwoFactorRequest request, CancellationToken cancellationToken = default);
    Task<LoginResponse> DemoOAuthAsync(DemoOAuthRequest request, CancellationToken cancellationToken = default);
    Task<LoginResponse> RefreshAsync(RefreshTokenRequest request, CancellationToken cancellationToken = default);
    Task<ForgotPasswordResponse> ForgotPasswordAsync(ForgotPasswordRequest request, CancellationToken cancellationToken = default);
    Task ResetPasswordAsync(ResetPasswordRequest request, CancellationToken cancellationToken = default);
    Task<UserProfileDto> GetProfileAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<UserProfileDto> UpdateProfileAsync(Guid userId, UpdateProfileRequest request, CancellationToken cancellationToken = default);
    Task<ToggleTwoFactorResponse> ToggleTwoFactorAsync(Guid userId, CancellationToken cancellationToken = default);
}

public interface ICatalogService
{
    Task<PagedResult<MovieListItemDto>> GetMoviesAsync(MovieFilterQuery query, CancellationToken cancellationToken = default);
    Task<MovieDetailDto> GetMovieBySlugAsync(string slug, Guid? currentUserId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<MovieListItemDto>> GetSimilarMoviesAsync(Guid movieId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<MovieListItemDto>> GetRecommendationsAsync(Guid? currentUserId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<GenreDto>> GetGenresAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<CollectionDto>> GetEditorialCollectionsAsync(CancellationToken cancellationToken = default);
}

public interface IOrderService
{
    Task<OrderPreviewResponse> PreviewOrderAsync(Guid userId, OrderPreviewRequest request, CancellationToken cancellationToken = default);
    Task<CheckoutResponse> CheckoutAsync(Guid userId, CheckoutRequest request, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<OrderDto>> GetMyOrdersAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<ReceiptDto> GetReceiptAsync(Guid userId, Guid orderId, CancellationToken cancellationToken = default);
}

public interface IPlaybackService
{
    Task<string> AuthorizeAndResolveStreamAsync(Guid userId, Guid movieId, CancellationToken cancellationToken = default);
    Task<PlaybackSourceDto> GetPlaybackSourcesAsync(Guid userId, Guid movieId, int season = 1, int episode = 1, CancellationToken cancellationToken = default);
    Task<WatchHistoryDto> UpdateProgressAsync(Guid userId, Guid movieId, int positionSeconds, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<WatchHistoryDto>> GetMyHistoryAsync(Guid userId, CancellationToken cancellationToken = default);
}

public sealed record StripeCheckoutSessionResponse(string SessionId, string CheckoutUrl, Guid OrderId);

public interface IStripeCheckoutService
{
    bool IsConfigured { get; }
    Task<StripeCheckoutSessionResponse> CreateCheckoutSessionAsync(Guid userId, CheckoutRequest request, string successUrl, string cancelUrl, CancellationToken cancellationToken = default);
    Task HandleWebhookAsync(string payloadJson, string stripeSignatureHeader, CancellationToken cancellationToken = default);
}

public interface IEngagementService
{
    Task<ReviewDto> UpsertReviewAsync(Guid userId, Guid movieId, CreateReviewRequest request, CancellationToken cancellationToken = default);
    Task ReportReviewAsync(Guid userId, Guid reviewId, ReportReviewRequest request, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<CollectionDto>> GetMyCollectionsAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<CollectionDto> CreateCollectionAsync(Guid userId, CreateCollectionRequest request, CancellationToken cancellationToken = default);
    Task DeleteCollectionAsync(Guid userId, Guid collectionId, CancellationToken cancellationToken = default);
    Task AddMovieToCollectionAsync(Guid userId, Guid collectionId, Guid movieId, CancellationToken cancellationToken = default);
    Task RemoveMovieFromCollectionAsync(Guid userId, Guid collectionId, Guid movieId, CancellationToken cancellationToken = default);
    Task ToggleWatchlistAsync(Guid userId, Guid movieId, bool add, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<NotificationDto>> GetNotificationsAsync(Guid userId, CancellationToken cancellationToken = default);
    Task MarkNotificationReadAsync(Guid userId, Guid notificationId, CancellationToken cancellationToken = default);
}

public interface IAdminService
{
    Task<MovieDetailDto> CreateMovieAsync(UpsertMovieRequest request, CancellationToken cancellationToken = default);
    Task<MovieDetailDto> UpdateMovieAsync(Guid movieId, UpsertMovieRequest request, CancellationToken cancellationToken = default);
    Task DeleteMovieAsync(Guid movieId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<PromoCodeDto>> GetPromoCodesAsync(CancellationToken cancellationToken = default);
    Task<PromoCodeDto> CreatePromoCodeAsync(CreatePromoCodeRequest request, CancellationToken cancellationToken = default);
    Task<PromoCodeDto> UpdatePromoCodeAsync(Guid promoId, UpdatePromoCodeRequest request, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<AdminReportComplaintDto>> GetComplaintsAsync(CancellationToken cancellationToken = default);
    Task ResolveComplaintAsync(Guid reportId, ResolveComplaintRequest request, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<AdminUserDto>> GetUsersAsync(CancellationToken cancellationToken = default);
    Task<AdminUserDto> UpdateUserAsync(Guid userId, UpdateUserAdminRequest request, CancellationToken cancellationToken = default);
    Task<AdminAnalyticsDto> GetAnalyticsAsync(DateTimeOffset? fromUtc, DateTimeOffset? toUtc, CancellationToken cancellationToken = default);
    Task<byte[]> ExportAnalyticsCsvAsync(DateTimeOffset? fromUtc, DateTimeOffset? toUtc, CancellationToken cancellationToken = default);
}
