"use client";

import {
  BookmarkSimple,
  Clock,
  Flag,
  FolderPlus,
  Play,
  Star,
} from "@phosphor-icons/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckoutModal } from "@/components/checkout/checkout-modal";
import { BlurFade } from "@/components/ui/blur-fade";
import { ScrollProgress } from "@/components/ui/scroll-progress";
import { StarRatingPicker } from "@/components/ui/star-rating-picker";
import { ApiError } from "@/lib/api/client";
import { accountApi, moviesApi } from "@/lib/api/endpoints";
import type { AccessType } from "@/lib/types/api";
import {
  formatDateRu,
  formatDuration,
  formatRemainingTime,
  formatRub,
} from "@/lib/utils/format";
import { useAuthStore } from "@/stores/auth-store";
import { MovieCard } from "./movie-card";

export function MovieDetailView({ slug }: { slug: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { accessToken, user } = useAuthStore();

  const [mode, setMode] = useState<AccessType>("Rent");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(9);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);
  const [reportMsg, setReportMsg] = useState<string | null>(null);
  const [selectedCollectionId, setSelectedCollectionId] = useState("");

  const { data: movie, isLoading, error } = useQuery({
    queryKey: ["movie-detail", slug, accessToken],
    queryFn: () => moviesApi.getBySlug(slug, accessToken),
  });

  const { data: similar } = useQuery({
    queryKey: ["movie-similar", movie?.id],
    queryFn: () => moviesApi.getSimilar(movie!.id),
    enabled: Boolean(movie?.id),
  });

  const { data: myCollections } = useQuery({
    queryKey: ["my-collections", accessToken],
    queryFn: () => accountApi.getCollections(accessToken!),
    enabled: Boolean(accessToken),
  });

  if (isLoading) {
    return (
      <div className="mx-auto w-[min(100%-32px,1240px)] py-16 text-xs text-[#8E8E98]">
        Загружаем страницу фильма...
      </div>
    );
  }

  if (error || !movie) {
    return (
      <div className="mx-auto w-[min(100%-32px,1240px)] py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#F4F4F6]">
          Фильм не найден
        </h1>
        <Link
          href="/catalog"
          className="mt-4 inline-block text-xs font-medium text-[#E5A93C] hover:underline"
        >
          Вернуться в каталог
        </Link>
      </div>
    );
  }

  const customCollections =
    myCollections?.filter((c) => c.type === "Custom") ?? [];
  const hasAccess = movie.userAccess?.hasAccess ?? false;

  const handleWatchlistToggle = async () => {
    if (!accessToken) {
      router.push("/auth/login");
      return;
    }
    await accountApi.toggleWatchlist(
      movie.id,
      !movie.isInWatchlist,
      accessToken
    );
    await queryClient.invalidateQueries({ queryKey: ["movie-detail", slug] });
    await queryClient.invalidateQueries({ queryKey: ["my-collections"] });
  };

  const handleAddToCustomCollection = async (collectionId: string) => {
    if (!accessToken || !collectionId) return;
    await accountApi.addMovieToCollection(collectionId, movie.id, accessToken);
    setSelectedCollectionId("");
    setReviewNotice("Фильм добавлен в подборку.");
    await queryClient.invalidateQueries({ queryKey: ["my-collections"] });
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) {
      router.push("/auth/login");
      return;
    }
    setReviewNotice(null);
    try {
      await accountApi.upsertReview(
        movie.id,
        { rating: reviewRating, comment: reviewComment },
        accessToken
      );
      setReviewComment("");
      setReviewNotice("Отзыв сохранён.");
      await queryClient.invalidateQueries({ queryKey: ["movie-detail", slug] });
    } catch (err) {
      setReviewNotice(
        err instanceof ApiError ? err.message : "Не удалось сохранить отзыв."
      );
    }
  };

  const handleReportReview = async (reviewId: string) => {
    if (!accessToken) {
      router.push("/auth/login");
      return;
    }
    try {
      await accountApi.reportReview(
        reviewId,
        "Нарушение правил / спойлер",
        accessToken
      );
      setReportMsg("Жалоба отправлена.");
    } catch (err) {
      setReportMsg(
        err instanceof ApiError ? err.message : "Не удалось отправить жалобу."
      );
    }
  };

  return (
    <div className="relative pb-24">
      <ScrollProgress className="fixed top-16 left-0 right-0 z-30 h-0.5 bg-[#E5A93C]" />

      {/* Subtle atmospheric poster backdrop */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[440px] overflow-hidden">
        <img
          src={movie.posterUrl || "/posters/default.svg"}
          alt=""
          aria-hidden="true"
          className="h-full w-full scale-110 object-cover opacity-15 blur-3xl"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#08080A]/40 via-[#08080A]/80 to-[#08080A]" />
      </div>

      <div className="relative z-10 mx-auto w-[min(100%-32px,1240px)]">
        <nav
          aria-label="Навигация"
          className="py-6 text-xs text-[#8E8E98]"
        >
          <Link href="/" className="hover:text-[#F4F4F6]">
            Главная
          </Link>{" "}
          <span className="mx-1.5 text-white/20">/</span>
          <Link href="/catalog" className="hover:text-[#F4F4F6]">
            Каталог
          </Link>{" "}
          <span className="mx-1.5 text-white/20">/</span>
          <span className="text-[#F4F4F6]">{movie.title}</span>
        </nav>

        <div className="grid gap-6 lg:grid-cols-[190px_1fr] lg:gap-10">
          {/* Desktop Left Poster + Info & Mobile Side-by-Side Hero Header */}
          <div className="hidden lg:block">
            <div className="overflow-hidden rounded-2xl border border-white/[0.1] bg-[#121216] shadow-xl shadow-black/50">
              <img
                src={movie.posterUrl || "/posters/default.svg"}
                alt={`Постер фильма «${movie.title}»`}
                className="aspect-[2/3] w-full object-cover"
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between font-mono text-[10px] text-[#8E8E98]">
              <span>4K UHD · HDR10</span>
              <span>{movie.ageRating}</span>
            </div>
          </div>

          <div className="pt-0.5">
            {/* Mobile Compact Header: small poster side-by-side with title & pill badges */}
            <div className="flex items-start gap-4 lg:block">
              <div className="w-[104px] shrink-0 overflow-hidden rounded-xl border border-white/[0.1] bg-[#121216] shadow-lg sm:w-[125px] lg:hidden">
                <img
                  src={movie.posterUrl || "/posters/default.svg"}
                  alt={`Постер фильма «${movie.title}»`}
                  className="aspect-[2/3] w-full object-cover"
                />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-[#E5A93C]">
                  {movie.genres.map((g) => g.name).join(" · ")}
                </p>

                <h1 className="font-display mt-1.5 text-2xl leading-[1.08] font-bold text-[#F4F4F6] sm:text-4xl lg:mt-2 lg:text-5xl">
                  {movie.title}
                </h1>

                <div className="mt-3 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-[#F4F4F6] lg:my-5 lg:border-y lg:border-white/[0.08] lg:py-3.5 lg:text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.1] bg-[#18181D] px-2.5 py-0.5 font-semibold lg:px-3 lg:py-1">
                    <Star
                      weight="fill"
                      className="h-3.5 w-3.5 text-[#E5A93C]"
                      aria-hidden="true"
                    />
                    <span className="tabular-nums">
                      {movie.averageRating.toFixed(1)}
                    </span>
                    <span className="font-sans text-[10px] font-normal text-[#8E8E98] lg:text-[11px]">
                      ({movie.reviewsCount})
                    </span>
                  </span>
                  <span className="rounded-full border border-white/[0.1] bg-[#18181D] px-2.5 py-0.5 font-semibold text-[#F4F4F6] lg:px-3 lg:py-1">
                    {movie.ageRating}
                  </span>
                  <span className="rounded-full border border-white/[0.1] bg-[#18181D] px-2.5 py-0.5 font-semibold text-[#F4F4F6] lg:px-3 lg:py-1">
                    {movie.releaseYear}
                  </span>
                  <span className="rounded-full border border-white/[0.1] bg-[#18181D] px-2.5 py-0.5 font-semibold text-[#F4F4F6] lg:px-3 lg:py-1">
                    {formatDuration(movie.durationMinutes)}
                  </span>
                </div>
              </div>
            </div>

            <p className="mt-5 max-w-2xl text-sm leading-relaxed text-[#D4D4DC] lg:mt-0">
              {movie.description}
            </p>

            <dl className="my-6 space-y-2.5 text-xs">
              <div className="flex gap-4">
                <dt className="w-24 shrink-0 text-[#8E8E98]">Режиссёр</dt>
                <dd className="font-medium text-[#F4F4F6]">{movie.director}</dd>
              </div>
              <div className="flex gap-4">
                <dt className="w-24 shrink-0 text-[#8E8E98]">В ролях</dt>
                <dd className="font-medium text-[#F4F4F6]">
                  {movie.actors.join(", ")}
                </dd>
              </div>
            </dl>

            {/* Purchase / Watch Box */}
            <div className="rounded-xl border border-white/[0.08] bg-[#121216] p-5">
              {hasAccess ? (
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E5A93C]/30 bg-[#E5A93C]/10 px-2.5 py-1 text-xs font-medium text-[#E5A93C]">
                      <Clock weight="fill" className="h-3.5 w-3.5" aria-hidden="true" />
                      {movie.userAccess?.isPermanent
                        ? "Куплено"
                        : `Аренда активна · осталось ${formatRemainingTime(
                            movie.userAccess?.expiresAtUtc ?? null
                          )}`}
                    </span>
                    <p className="mt-2 text-xs text-[#8E8E98]">
                      Фильм готов к просмотру в Full HD и 4K.
                    </p>
                  </div>
                  <Link
                    href={`/watch/${movie.slug}`}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#E5A93C] px-6 text-xs font-semibold text-[#08080A] transition-colors hover:bg-[#EEB952]"
                  >
                    <Play weight="fill" className="h-4 w-4" aria-hidden="true" />
                    Смотреть
                  </Link>
                </div>
              ) : (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label
                      className={`flex cursor-pointer items-center gap-3 rounded-lg border p-4 transition-colors ${
                        mode === "Rent"
                          ? "border-[#E5A93C] bg-[#1A1A20]"
                          : "border-white/[0.08] bg-[#0C0C0F] hover:border-white/20"
                      }`}
                    >
                      <input
                        type="radio"
                        name="accessMode"
                        checked={mode === "Rent"}
                        onChange={() => setMode("Rent")}
                        className="accent-[#E5A93C]"
                      />
                      <div>
                        <b className="block text-xs font-semibold text-[#F4F4F6]">
                          Арендовать
                        </b>
                        <small className="text-[11px] text-[#8E8E98]">
                          Доступ на {movie.rentalDurationHours} ч
                        </small>
                      </div>
                      <strong className="ml-auto font-mono text-sm font-semibold text-[#F4F4F6] tabular-nums">
                        {formatRub(movie.rentalPrice)}
                      </strong>
                    </label>

                    <label
                      className={`flex cursor-pointer items-center gap-3 rounded-lg border p-4 transition-colors ${
                        mode === "Purchase"
                          ? "border-[#E5A93C] bg-[#1A1A20]"
                          : "border-white/[0.08] bg-[#0C0C0F] hover:border-white/20"
                      }`}
                    >
                      <input
                        type="radio"
                        name="accessMode"
                        checked={mode === "Purchase"}
                        onChange={() => setMode("Purchase")}
                        className="accent-[#E5A93C]"
                      />
                      <div>
                        <b className="block text-xs font-semibold text-[#F4F4F6]">
                          Купить
                        </b>
                        <small className="text-[11px] text-[#8E8E98]">
                          Без ограничения по времени
                        </small>
                      </div>
                      <strong className="ml-auto font-mono text-sm font-semibold text-[#F4F4F6] tabular-nums">
                        {formatRub(movie.purchasePrice)}
                      </strong>
                    </label>
                  </div>

                  {movie.userAccess?.denialCode === "RENTAL_EXPIRED" && (
                    <p className="mt-3 text-xs text-[#E5A93C]">
                      Срок аренды истёк. Оформите продление или покупку.
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        if (!accessToken) {
                          router.push("/auth/login");
                          return;
                        }
                        setCheckoutOpen(true);
                      }}
                      className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg bg-[#E5A93C] px-6 text-xs font-semibold text-[#08080A] transition-colors hover:bg-[#EEB952]"
                    >
                      <Play weight="fill" className="h-4 w-4" aria-hidden="true" />
                      {mode === "Rent"
                        ? `Арендовать за ${formatRub(movie.rentalPrice)}`
                        : `Купить за ${formatRub(movie.purchasePrice)}`}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleWatchlistToggle()}
                      className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border px-4 text-xs font-medium transition-colors ${
                        movie.isInWatchlist
                          ? "border-[#E5A93C]/40 bg-[#E5A93C]/10 text-[#E5A93C]"
                          : "border-white/[0.1] bg-[#1A1A20] text-[#F4F4F6] hover:bg-white/[0.08]"
                      }`}
                    >
                      <BookmarkSimple
                        weight={movie.isInWatchlist ? "fill" : "regular"}
                        className="h-4 w-4"
                        aria-hidden="true"
                      />
                      {movie.isInWatchlist ? "В избранном" : "В избранное"}
                    </button>

                    {user && customCollections.length > 0 && (
                      <div className="flex items-center gap-2">
                        <FolderPlus
                          weight="regular"
                          className="h-4 w-4 text-[#8E8E98]"
                          aria-hidden="true"
                        />
                        <select
                          aria-label="Добавить в подборку"
                          value={selectedCollectionId}
                          onChange={(e) =>
                            void handleAddToCustomCollection(e.target.value)
                          }
                          className="h-11 rounded-lg border border-white/[0.1] bg-[#1A1A20] px-3 text-xs font-medium text-[#F4F4F6]"
                        >
                          <option value="">В подборку...</option>
                          {customCollections.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Reviews Section */}
        <section className="mt-16 grid gap-10 border-t border-white/[0.08] pt-12 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#F4F4F6]">
              Отзывы зрителей
            </h2>
            <p className="mt-1.5 text-xs text-[#8E8E98]">
              Оценить фильм можно после аренды или покупки.
            </p>

            <form onSubmit={handleReviewSubmit} className="mt-6 space-y-4">
              <StarRatingPicker
                value={reviewRating}
                onChange={setReviewRating}
                max={10}
                label="Оценка фильма"
              />

              <div>
                <label
                  htmlFor="review-comment"
                  className="mb-1.5 block text-xs font-medium text-[#D4D4DC]"
                >
                  Комментарий
                </label>
                <textarea
                  id="review-comment"
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Впечатления о фильме"
                  className="w-full rounded-lg border border-white/[0.1] bg-[#121216] p-3 text-xs text-[#F4F4F6] placeholder:text-[#666670] focus:border-[#E5A93C] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="cursor-pointer rounded-lg bg-[#1A1A20] border border-white/[0.12] px-5 py-2.5 text-xs font-semibold text-[#F4F4F6] transition-colors hover:bg-white/[0.1]"
              >
                Отправить отзыв
              </button>

              {reviewNotice && (
                <p aria-live="polite" className="text-xs text-[#E5A93C]">
                  {reviewNotice}
                </p>
              )}
            </form>
          </div>

          <div className="space-y-4">
            {reportMsg && (
              <p className="rounded-lg border border-white/[0.08] bg-[#121216] px-4 py-2.5 text-xs text-[#E5A93C]">
                {reportMsg}
              </p>
            )}
            {movie.reviews.length === 0 ? (
              <div className="rounded-xl border border-white/[0.08] bg-[#121216] p-6 text-xs text-[#8E8E98]">
                Отзывов пока нет.
              </div>
            ) : (
              movie.reviews.map((r) => (
                <article
                  key={r.id}
                  className="rounded-xl border border-white/[0.08] bg-[#121216] p-5"
                >
                  <div className="flex items-center gap-3 text-xs">
                    <strong className="font-medium text-[#F4F4F6]">
                      {r.authorName}
                    </strong>
                    <span className="font-mono text-[11px] text-[#8E8E98]">
                      {formatDateRu(r.createdAtUtc)}
                    </span>
                    <span className="ml-auto inline-flex items-center gap-1 font-mono font-semibold text-[#E5A93C] tabular-nums">
                      <Star weight="fill" className="h-3.5 w-3.5" aria-hidden="true" />
                      {r.rating}
                    </span>
                  </div>
                  {r.comment && (
                    <p className="mt-3 text-xs leading-relaxed text-[#D4D4DC]">
                      {r.comment}
                    </p>
                  )}
                  {user && user.id !== r.userId && (
                    <button
                      type="button"
                      onClick={() => void handleReportReview(r.id)}
                      className="mt-3 inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[#8E8E98] hover:text-[#E5A93C]"
                    >
                      <Flag weight="regular" className="h-3.5 w-3.5" aria-hidden="true" />
                      Пожаловаться
                    </button>
                  )}
                </article>
              ))
            )}
          </div>
        </section>

        {/* Similar Movies */}
        {similar && similar.length > 0 && (
          <section className="mt-16 border-t border-white/[0.08] pt-12">
            <h2 className="font-display mb-6 text-2xl font-bold text-[#F4F4F6]">
              Похожие фильмы
            </h2>
            <div className="grid grid-cols-2 items-stretch gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {similar.slice(0, 5).map((m, idx) => (
                <BlurFade key={m.id} delay={0.04 * idx} inView>
                  <MovieCard movie={m} />
                </BlurFade>
              ))}
            </div>
          </section>
        )}
      </div>

      <CheckoutModal
        movie={movie}
        accessType={mode}
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
      />
    </div>
  );
}
