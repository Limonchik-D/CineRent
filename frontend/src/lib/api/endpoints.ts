import { API_BASE_URL, apiFetch } from "@/lib/api/client";
import type {
  AccessType,
  AdminAnalyticsDto,
  AdminReportComplaintDto,
  AdminUserDto,
  CheckoutResponse,
  CollectionDto,
  CreatePromoCodeRequest,
  ForgotPasswordResponse,
  GenreDto,
  LoginResponse,
  MovieDetailDto,
  MovieListItemDto,
  NotificationDto,
  OrderDto,
  OrderPreviewResponse,
  PagedResult,
  PaymentProvider,
  PlaybackSourceDto,
  PromoCodeDto,
  ReceiptDto,
  RegisterResponse,
  ReviewDto,
  TmdbMovieDetailsDto,
  TmdbSearchResultDto,
  UpsertMovieRequest,
  UserProfileDto,
  UserRole,
  WatchHistoryDto,
} from "@/lib/types/api";

export interface MovieFilterParams {
  search?: string;
  genreIds?: number[];
  yearFrom?: number;
  yearTo?: number;
  minRating?: number;
  durationBucket?: string;
  collectionType?: string;
  sortBy?: string;
  page?: number;
  pageSize?: number;
}

export const authApi = {
  register: (body: { email: string; password: string; displayName: string }) =>
    apiFetch<RegisterResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  verifyEmail: (body: { email: string; code: string }) =>
    apiFetch<{ message: string }>("/auth/verify-email", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  login: (body: { email: string; password: string }) =>
    apiFetch<LoginResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  verifyTwoFactor: (body: { email: string; code: string }) =>
    apiFetch<LoginResponse>("/auth/2fa/verify", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  demoOAuth: (body: { provider: string; email: string; displayName: string }) =>
    apiFetch<LoginResponse>("/auth/oauth/demo", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  forgotPassword: (email: string) =>
    apiFetch<ForgotPasswordResponse>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  resetPassword: (body: { email: string; token: string; newPassword: string }) =>
    apiFetch<{ message: string }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  getMe: (token: string) => apiFetch<UserProfileDto>("/me", { token }),
  updateMe: (
    token: string,
    body: { displayName: string; notifyNewReleases: boolean; notifyPromos: boolean }
  ) =>
    apiFetch<UserProfileDto>("/me", {
      method: "PATCH",
      token,
      body: JSON.stringify(body),
    }),
  toggleTwoFactor: (token: string) =>
    apiFetch<{ twoFactorEnabled: boolean }>("/me/2fa/toggle", {
      method: "POST",
      token,
    }),
};

export const moviesApi = {
  getMovies: (params: MovieFilterParams = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set("search", params.search);
    if (params.genreIds?.length) {
      params.genreIds.forEach((id) => qs.append("genreIds", String(id)));
    }
    if (params.yearFrom) qs.set("yearFrom", String(params.yearFrom));
    if (params.yearTo) qs.set("yearTo", String(params.yearTo));
    if (params.minRating) qs.set("minRating", String(params.minRating));
    if (params.durationBucket) qs.set("durationBucket", params.durationBucket);
    if (params.collectionType) qs.set("collectionType", params.collectionType);
    if (params.sortBy) qs.set("sortBy", params.sortBy);
    qs.set("page", String(params.page ?? 1));
    qs.set("pageSize", String(params.pageSize ?? 12));
    return apiFetch<PagedResult<MovieListItemDto>>(`/movies?${qs.toString()}`);
  },
  getBySlug: (slug: string, token?: string | null) =>
    apiFetch<MovieDetailDto>(`/movies/${encodeURIComponent(slug)}`, { token }),
  getSimilar: (movieId: string) =>
    apiFetch<MovieListItemDto[]>(`/movies/${movieId}/similar`),
  getRecommendations: (token?: string | null) =>
    apiFetch<MovieListItemDto[]>("/recommendations", { token }),
  getGenres: () => apiFetch<GenreDto[]>("/genres"),
  getEditorialCollections: () =>
    apiFetch<CollectionDto[]>("/collections/editorial"),
  getUpcoming: () => apiFetch<TmdbSearchResultDto[]>("/movies/upcoming"),
  getPlaybackSources: (
    movieId: string,
    token: string,
    season = 1,
    episode = 1
  ) =>
    apiFetch<PlaybackSourceDto>(
      `/movies/${movieId}/playback?season=${season}&episode=${episode}`,
      { token }
    ),
  getStreamUrl: (movieId: string, token: string) =>
    `${API_BASE_URL}/movies/${movieId}/stream?access_token=${encodeURIComponent(token)}`,
  updateProgress: (movieId: string, positionSeconds: number, token: string) =>
    apiFetch<WatchHistoryDto>(`/movies/${movieId}/progress`, {
      method: "PUT",
      token,
      body: JSON.stringify({ positionSeconds }),
    }),
};

export const ordersApi = {
  preview: (
    body: { movieId: string; accessType: AccessType; promoCode?: string },
    token: string
  ) =>
    apiFetch<OrderPreviewResponse>("/orders/preview", {
      method: "POST",
      token,
      body: JSON.stringify(body),
    }),
  checkout: (
    body: {
      movieId: string;
      accessType: AccessType;
      provider: PaymentProvider;
      promoCode?: string;
      simulatePaymentFailure?: boolean;
    },
    token: string
  ) =>
    apiFetch<CheckoutResponse>("/orders/checkout", {
      method: "POST",
      token,
      body: JSON.stringify(body),
    }),
  getMyOrders: (token: string) =>
    apiFetch<OrderDto[]>("/me/orders", { token }),
  getReceipt: (orderId: string, token: string) =>
    apiFetch<ReceiptDto>(`/me/orders/${orderId}/receipt`, { token }),
  getStripeStatus: () =>
    apiFetch<{ configured: boolean }>("/payments/stripe/status"),
  createStripeSession: (
    body: {
      movieId: string;
      accessType: AccessType;
      provider: PaymentProvider;
      promoCode?: string;
    },
    token: string
  ) =>
    apiFetch<{ sessionId: string; checkoutUrl: string; orderId: string }>(
      "/payments/stripe/checkout-session",
      {
        method: "POST",
        token,
        body: JSON.stringify(body),
      }
    ),
};

export const accountApi = {
  getHistory: (token: string) =>
    apiFetch<WatchHistoryDto[]>("/me/history", { token }),
  getCollections: (token: string) =>
    apiFetch<CollectionDto[]>("/me/collections", { token }),
  createCollection: (
    body: { title: string; description?: string },
    token: string
  ) =>
    apiFetch<CollectionDto>("/me/collections", {
      method: "POST",
      token,
      body: JSON.stringify(body),
    }),
  deleteCollection: (collectionId: string, token: string) =>
    apiFetch<void>(`/me/collections/${collectionId}`, {
      method: "DELETE",
      token,
    }),
  addMovieToCollection: (
    collectionId: string,
    movieId: string,
    token: string
  ) =>
    apiFetch<void>(`/me/collections/${collectionId}/movies/${movieId}`, {
      method: "POST",
      token,
    }),
  removeMovieFromCollection: (
    collectionId: string,
    movieId: string,
    token: string
  ) =>
    apiFetch<void>(`/me/collections/${collectionId}/movies/${movieId}`, {
      method: "DELETE",
      token,
    }),
  toggleWatchlist: (movieId: string, add: boolean, token: string) =>
    apiFetch<void>(`/me/watchlist/${movieId}`, {
      method: add ? "POST" : "DELETE",
      token,
    }),
  upsertReview: (
    movieId: string,
    body: { rating: number; comment: string },
    token: string
  ) =>
    apiFetch<ReviewDto>(`/movies/${movieId}/reviews`, {
      method: "POST",
      token,
      body: JSON.stringify(body),
    }),
  reportReview: (reviewId: string, reason: string, token: string) =>
    apiFetch<{ message: string }>(`/reviews/${reviewId}/report`, {
      method: "POST",
      token,
      body: JSON.stringify({ reason }),
    }),
  getNotifications: (token: string) =>
    apiFetch<NotificationDto[]>("/me/notifications", { token }),
  markNotificationRead: (id: string, token: string) =>
    apiFetch<void>(`/me/notifications/${id}/read`, {
      method: "PATCH",
      token,
    }),
};

export const adminApi = {
  createMovie: (body: UpsertMovieRequest, token: string) =>
    apiFetch<MovieDetailDto>("/admin/movies", {
      method: "POST",
      token,
      body: JSON.stringify(body),
    }),
  updateMovie: (movieId: string, body: UpsertMovieRequest, token: string) =>
    apiFetch<MovieDetailDto>(`/admin/movies/${movieId}`, {
      method: "PUT",
      token,
      body: JSON.stringify(body),
    }),
  lookupPoster: (title: string, token: string) =>
    apiFetch<{ posterUrl: string | null }>(
      `/admin/movies/lookup-poster?title=${encodeURIComponent(title)}`,
      { token }
    ),
  searchTmdb: (q: string, token: string) =>
    apiFetch<TmdbSearchResultDto[]>(
      `/admin/tmdb/search?q=${encodeURIComponent(q)}`,
      { token }
    ),
  getTmdbDetails: (mediaType: string, tmdbId: number, token: string) =>
    apiFetch<TmdbMovieDetailsDto>(
      `/admin/tmdb/details/${encodeURIComponent(mediaType)}/${tmdbId}`,
      { token }
    ),
  deleteMovie: (movieId: string, token: string) =>
    apiFetch<void>(`/admin/movies/${movieId}`, {
      method: "DELETE",
      token,
    }),
  getPromoCodes: (token: string) =>
    apiFetch<PromoCodeDto[]>("/admin/promo-codes", { token }),
  createPromoCode: (body: CreatePromoCodeRequest, token: string) =>
    apiFetch<PromoCodeDto>("/admin/promo-codes", {
      method: "POST",
      token,
      body: JSON.stringify(body),
    }),
  updatePromoCode: (
    promoId: string,
    body: { isActive: boolean; maxUses: number; validUntilUtc: string },
    token: string
  ) =>
    apiFetch<PromoCodeDto>(`/admin/promo-codes/${promoId}`, {
      method: "PATCH",
      token,
      body: JSON.stringify(body),
    }),
  getComplaints: (token: string) =>
    apiFetch<AdminReportComplaintDto[]>("/admin/reports/complaints", { token }),
  resolveComplaint: (
    reportId: string,
    hideReview: boolean,
    token: string
  ) =>
    apiFetch<void>(`/admin/reports/complaints/${reportId}`, {
      method: "PATCH",
      token,
      body: JSON.stringify({ hideReview }),
    }),
  getUsers: (token: string) =>
    apiFetch<AdminUserDto[]>("/admin/users", { token }),
  updateUser: (
    userId: string,
    body: { role: UserRole; isBlocked: boolean },
    token: string
  ) =>
    apiFetch<AdminUserDto>(`/admin/users/${userId}`, {
      method: "PATCH",
      token,
      body: JSON.stringify(body),
    }),
  getAnalytics: (token: string) =>
    apiFetch<AdminAnalyticsDto>("/admin/analytics", { token }),
  downloadAnalyticsCsv: async (token: string) => {
    const res = await fetch(`${API_BASE_URL}/admin/analytics/export`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error("Не удалось выгрузить CSV отчёт.");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cinerent-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  },
};
