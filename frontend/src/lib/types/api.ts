export type UserRole = "User" | "Support" | "Admin";
export type AccessType = "Rent" | "Purchase";
export type OrderStatus = "Pending" | "Paid" | "Failed" | "Refunded";
export type PaymentProvider = "DemoCard" | "DemoWallet";
export type DiscountType = "Percent" | "Fixed";
export type CollectionType = "Editorial" | "Watchlist" | "Custom";
export type ReviewStatus = "Published" | "Hidden" | "Deleted";
export type ReportStatus = "Open" | "ResolvedHidden" | "Dismissed";
export type NotificationType = "OrderPaid" | "RentalExpiring" | "NewMovie" | "Promo";

export interface GenreDto {
  id: number;
  name: string;
  slug: string;
}

export interface MovieAccessDto {
  hasAccess: boolean;
  isPermanent: boolean;
  expiresAtUtc: string | null;
  remainingMinutes: number | null;
  denialCode: string | null;
}

export interface MovieListItemDto {
  id: string;
  title: string;
  slug: string;
  director: string;
  releaseYear: number;
  durationMinutes: number;
  ageRating: string;
  posterUrl: string;
  rentalPrice: number;
  purchasePrice: number;
  averageRating: number;
  reviewsCount: number;
  viewsCount: number;
  genres: GenreDto[];
  tmdbId?: number | null;
  mediaType?: string;
  backdropUrl?: string | null;
  releaseDate?: string | null;
}

export interface ReviewDto {
  id: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface MovieDetailDto extends MovieListItemDto {
  description: string;
  actors: string[];
  trailerUrl: string | null;
  rentalDurationHours: number;
  userAccess: MovieAccessDto | null;
  isInWatchlist: boolean;
  reviews: ReviewDto[];
  imdbId?: string | null;
  seasonsCount?: number | null;
}

export interface PlaybackSourceDto {
  movieId: string;
  title: string;
  mediaType: string;
  tmdbId: number | null;
  imdbId: string | null;
  seasonsCount: number | null;
  season: number;
  episode: number;
  vidSrcUrl: string | null;
  superEmbedUrl: string | null;
  localStreamUrl: string;
  hasAccess: boolean;
  isPermanent: boolean;
  expiresAtUtc: string | null;
  isExternalDemo: boolean;
}

export interface TmdbSearchResultDto {
  tmdbId: number;
  mediaType: string;
  title: string;
  originalTitle: string | null;
  overview: string;
  releaseYear: number;
  releaseDate: string | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  tmdbRating: number;
}

export interface TmdbMovieDetailsDto {
  tmdbId: number;
  imdbId: string | null;
  mediaType: string;
  title: string;
  overview: string;
  director: string;
  actors: string[];
  releaseYear: number;
  releaseDate: string | null;
  durationMinutes: number;
  ageRating: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  seasonsCount: number | null;
  genreNames: string[];
  tmdbRating: number;
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface UserProfileDto {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  isEmailVerified: boolean;
  twoFactorEnabled: boolean;
  notifyNewReleases: boolean;
  notifyPromos: boolean;
}

export interface RegisterResponse {
  userId: string;
  email: string;
  message: string;
  devVerificationCode: string | null;
}

export interface LoginResponse {
  requiresTwoFactor: boolean;
  accessToken: string | null;
  refreshToken: string | null;
  user: UserProfileDto | null;
  devTwoFactorCode: string | null;
  message: string | null;
}

export interface ForgotPasswordResponse {
  message: string;
  devResetToken: string | null;
}

export interface OrderPreviewResponse {
  movieId: string;
  movieTitle: string;
  accessType: AccessType;
  subtotalAmount: number;
  discountAmount: number;
  totalAmount: number;
  promoApplied: boolean;
  promoRejectionReason: string | null;
}

export interface CheckoutResponse {
  orderId: string;
  status: OrderStatus;
  receiptNumber: string | null;
  totalAmount: number;
  isPermanent: boolean;
  expiresAtUtc: string | null;
  message: string;
}

export interface OrderDto {
  id: string;
  movieId: string;
  movieTitle: string;
  movieSlug: string;
  accessType: AccessType;
  subtotalAmount: number;
  discountAmount: number;
  totalAmount: number;
  status: OrderStatus;
  receiptNumber: string | null;
  createdAtUtc: string;
  rentalExpiresAtUtc: string | null;
}

export interface ReceiptDto {
  receiptNumber: string;
  orderId: string;
  customerEmail: string;
  customerName: string;
  movieTitle: string;
  accessType: AccessType;
  provider: PaymentProvider;
  externalTxId: string;
  subtotalAmount: number;
  discountAmount: number;
  totalAmount: number;
  paidAtUtc: string;
}

export interface WatchHistoryDto {
  movieId: string;
  title: string;
  slug: string;
  posterUrl: string;
  durationMinutes: number;
  positionSeconds: number;
  isCompleted: boolean;
  lastWatchedAtUtc: string;
}

export interface CollectionDto {
  id: string;
  title: string;
  type: CollectionType;
  description: string | null;
  movies: MovieListItemDto[];
}

export interface NotificationDto {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  createdAtUtc: string;
}

export interface UpsertMovieRequest {
  title: string;
  description: string;
  director: string;
  actors: string[];
  releaseYear: number;
  durationMinutes: number;
  ageRating: string;
  posterUrl: string;
  trailerUrl: string | null;
  videoAssetKey: string;
  rentalPrice: number;
  purchasePrice: number;
  rentalDurationHours: number;
  genreIds: number[];
  isPublished: boolean;
  tmdbId?: number | null;
  imdbId?: string | null;
  mediaType?: string;
  backdropUrl?: string | null;
  releaseDate?: string | null;
  seasonsCount?: number | null;
}

export interface PromoCodeDto {
  id: string;
  code: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount: number;
  maxUses: number;
  usedCount: number;
  validFromUtc: string;
  validUntilUtc: string;
  isActive: boolean;
}

export interface CreatePromoCodeRequest {
  code: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount: number;
  maxUses: number;
  validFromUtc: string;
  validUntilUtc: string;
  isActive: boolean;
}

export interface AdminReportComplaintDto {
  reportId: string;
  reviewId: string;
  movieTitle: string;
  reviewAuthor: string;
  reviewRating: number;
  reviewComment: string;
  reviewStatus: ReviewStatus;
  reporterEmail: string;
  reason: string;
  status: ReportStatus;
  createdAtUtc: string;
}

export interface AdminUserDto {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  isEmailVerified: boolean;
  twoFactorEnabled: boolean;
  isBlocked: boolean;
  createdAtUtc: string;
}

export interface TopMovieRevenueDto {
  movieId: string;
  title: string;
  rentalsCount: number;
  purchasesCount: number;
  viewsCount: number;
  revenue: number;
}

export interface DailyRevenueDto {
  date: string;
  ordersCount: number;
  revenue: number;
}

export interface AdminAnalyticsDto {
  fromUtc: string;
  toUtc: string;
  totalRevenue: number;
  totalRentals: number;
  totalPurchases: number;
  totalUsers: number;
  totalViews: number;
  topMovies: TopMovieRevenueDto[];
  dailyBreakdown: DailyRevenueDto[];
}

export interface ProblemDetailsError {
  status?: number;
  title?: string;
  detail?: string;
  code?: string;
}
