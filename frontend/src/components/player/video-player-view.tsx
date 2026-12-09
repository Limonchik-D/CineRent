"use client";

import {
  ArrowLeft,
  CheckCircle,
  Clock,
  Lock,
  PlayCircle,
  ShieldCheck,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatedBackground } from "@/components/ui/animated-background";
import { moviesApi } from "@/lib/api/endpoints";
import { formatCountdown, formatDuration } from "@/lib/utils/format";
import { useAuthStore } from "@/stores/auth-store";

type PlayerSourceMode = "vidsrc" | "superembed";

export function VideoPlayerView({ slug }: { slug: string }) {
  const { accessToken, hasHydrated } = useAuthStore();
  const [nowMs, setNowMs] = useState(0);
  const [sourceMode, setSourceMode] = useState<PlayerSourceMode>("vidsrc");
  const [season, setSeason] = useState(1);
  const [episode, setEpisode] = useState(1);

  const { data: movie, isLoading } = useQuery({
    queryKey: ["movie-detail", slug, accessToken],
    queryFn: () => moviesApi.getBySlug(slug, accessToken),
    enabled: hasHydrated,
  });

  const canStream = Boolean(accessToken && movie?.userAccess?.hasAccess);

  const { data: playback } = useQuery({
    queryKey: ["movie-playback", movie?.id, accessToken, season, episode],
    queryFn: () =>
      moviesApi.getPlaybackSources(movie!.id, accessToken!, season, episode),
    enabled: Boolean(movie?.id && canStream),
  });

  useEffect(() => {
    if (!movie?.userAccess || movie.userAccess.isPermanent) return;
    const init = setTimeout(() => setNowMs(Date.now()), 0);
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => {
      clearTimeout(init);
      clearInterval(timer);
    };
  }, [movie?.userAccess]);

  const isPermanent = Boolean(movie?.userAccess?.isPermanent);

  const countdown = (() => {
    if (!movie?.userAccess) return "—";
    if (isPermanent) return "Куплено";
    if (!movie.userAccess.expiresAtUtc || nowMs === 0) return "—";
    const diffMs = new Date(movie.userAccess.expiresAtUtc).getTime() - nowMs;
    if (diffMs <= 0) return "00:00:00";
    return formatCountdown(movie.userAccess.expiresAtUtc);
  })();

  const isSeries =
    playback?.mediaType === "tv" || movie?.mediaType === "tv";
  const maxSeasons = Math.max(
    1,
    playback?.seasonsCount ?? movie?.seasonsCount ?? 1
  );

  const activeUrl =
    sourceMode === "superembed"
      ? playback?.superEmbedUrl ?? playback?.vidSrcUrl
      : playback?.vidSrcUrl ?? playback?.superEmbedUrl;

  return (
    <div className="min-h-screen bg-[#08080A] text-[#F4F4F6]">
      <header className="flex h-16 items-center justify-between border-b border-white/[0.08] bg-[#08080A]/90 px-4 backdrop-blur sm:px-8">
        <Link
          href={`/movies/${slug}`}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#D4D4DC] hover:text-[#E5A93C]"
        >
          <ArrowLeft weight="regular" className="h-4 w-4" aria-hidden="true" />
          К фильму
        </Link>

        <span className="hidden font-display text-xs font-bold tracking-tight text-[#F4F4F6] sm:inline">
          Cine<span className="text-[#E5A93C]">Rent</span>
        </span>

        <Link
          href="/account"
          className="text-xs font-medium text-[#8E8E98] hover:text-[#F4F4F6]"
        >
          Моё кино
        </Link>
      </header>

      <main
        id="main-content"
        className="mx-auto w-[min(100%-32px,1180px)] py-8 sm:py-10"
      >
        {isLoading || !hasHydrated ? (
          <p className="text-xs text-[#8E8E98]">Загрузка плеера...</p>
        ) : !movie ? (
          <div className="py-16 text-center">
            <h1 className="font-display text-2xl font-bold">Фильм не найден</h1>
            <Link
              href="/catalog"
              className="mt-4 inline-block text-xs font-medium text-[#E5A93C] hover:underline"
            >
              В каталог
            </Link>
          </div>
        ) : (
          <>
            <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#F4F4F6] sm:text-4xl">
                  {movie.title}
                </h1>
                <p className="mt-1.5 font-mono text-xs text-[#8E8E98]">
                  {movie.director} · {movie.releaseYear} ·{" "}
                  {formatDuration(movie.durationMinutes)}
                </p>
              </div>

              {movie.userAccess?.hasAccess && (
                <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/[0.1] bg-[#121216] px-3.5 py-1.5">
                  {isPermanent ? (
                    <>
                      <CheckCircle
                        weight="fill"
                        className="h-4 w-4 text-emerald-400"
                        aria-hidden="true"
                      />
                      <span className="text-xs font-semibold text-emerald-400">
                        Куплено
                      </span>
                    </>
                  ) : (
                    <>
                      <Clock
                        weight="fill"
                        className="h-4 w-4 text-[#E5A93C]"
                        aria-hidden="true"
                      />
                      <span className="font-mono text-xs font-semibold text-[#F4F4F6] tabular-nums">
                        {countdown}
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Compact Source Tabs (no HTTP 206, crisp single-line pills) */}
            {canStream && playback && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#121216] p-1">
                  <PlayCircle
                    weight="fill"
                    className="ml-1.5 h-4 w-4 shrink-0 text-[#E5A93C]"
                    aria-hidden="true"
                  />
                  <AnimatedBackground
                    value={sourceMode}
                    onValueChange={(next) => {
                      if (next) setSourceMode(next as PlayerSourceMode);
                    }}
                    className="rounded-full bg-[#E5A93C]"
                    transition={{ type: "spring", bounce: 0.16, duration: 0.3 }}
                  >
                    <button
                      type="button"
                      data-id="vidsrc"
                      className={`cursor-pointer whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                        sourceMode === "vidsrc"
                          ? "font-semibold text-[#08080A]"
                          : "text-[#8E8E98] hover:text-[#F4F4F6]"
                      }`}
                    >
                      Плеер 1 · VidSrc
                    </button>
                    <button
                      type="button"
                      data-id="superembed"
                      className={`cursor-pointer whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                        sourceMode === "superembed"
                          ? "font-semibold text-[#08080A]"
                          : "text-[#8E8E98] hover:text-[#F4F4F6]"
                      }`}
                    >
                      Плеер 2 · SuperEmbed
                    </button>
                  </AnimatedBackground>
                </div>

                {isSeries && (
                  <div className="flex items-center gap-2 font-mono text-xs">
                    <label className="flex items-center gap-1.5 text-[#8E8E98]">
                      Сезон
                      <select
                        value={season}
                        onChange={(e) => setSeason(Number(e.target.value))}
                        className="h-8 rounded-full border border-white/[0.1] bg-[#121216] px-2.5 text-[#F4F4F6]"
                      >
                        {Array.from({ length: maxSeasons }, (_, i) => i + 1).map(
                          (s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          )
                        )}
                      </select>
                    </label>
                    <label className="flex items-center gap-1.5 text-[#8E8E98]">
                      Серия
                      <select
                        value={episode}
                        onChange={(e) => setEpisode(Number(e.target.value))}
                        className="h-8 rounded-full border border-white/[0.1] bg-[#121216] px-2.5 text-[#F4F4F6]"
                      >
                        {Array.from({ length: 24 }, (_, i) => i + 1).map(
                          (ep) => (
                            <option key={ep} value={ep}>
                              {ep}
                            </option>
                          )
                        )}
                      </select>
                    </label>
                  </div>
                )}
              </div>
            )}

            <div className="aspect-video overflow-hidden rounded-2xl border border-white/[0.1] bg-[#121216] shadow-2xl shadow-black/70">
              {!accessToken ? (
                <div className="grid h-full place-items-center p-6 text-center">
                  <div>
                    <Lock
                      weight="fill"
                      className="mx-auto h-10 w-10 text-[#E5A93C]"
                      aria-hidden="true"
                    />
                    <h2 className="font-display mt-3 text-xl font-bold">
                      Нужна авторизация
                    </h2>
                    <p className="mt-2 text-xs text-[#8E8E98]">
                      Войдите в аккаунт для проверки доступа к просмотру.
                    </p>
                    <Link
                      href="/auth/login"
                      className="mt-5 inline-block rounded-lg bg-[#E5A93C] px-5 py-2.5 text-xs font-semibold text-[#08080A] hover:bg-[#EEB952]"
                    >
                      Войти
                    </Link>
                  </div>
                </div>
              ) : !canStream ? (
                <div className="grid h-full place-items-center p-6 text-center">
                  <div>
                    <Clock
                      weight="fill"
                      className="mx-auto h-10 w-10 text-[#E5A93C]"
                      aria-hidden="true"
                    />
                    <h2 className="font-display mt-3 text-xl font-bold">
                      {movie.userAccess?.denialCode === "RENTAL_EXPIRED"
                        ? "Срок аренды истёк"
                        : "Доступ не оформлен"}
                    </h2>
                    <p className="mt-2 text-xs text-[#8E8E98]">
                      Оформите аренду на {movie.rentalDurationHours} ч или покупку
                      на странице фильма.
                    </p>
                    <Link
                      href={`/movies/${movie.slug}`}
                      className="mt-5 inline-block rounded-lg bg-[#E5A93C] px-5 py-2.5 text-xs font-semibold text-[#08080A] hover:bg-[#EEB952]"
                    >
                      К оформлению
                    </Link>
                  </div>
                </div>
              ) : activeUrl ? (
                <iframe
                  key={activeUrl}
                  title={`Плеер — ${movie.title}`}
                  src={activeUrl}
                  allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                  allowFullScreen
                  referrerPolicy="no-referrer"
                  className="h-full w-full border-0"
                />
              ) : (
                <div className="grid h-full place-items-center p-6 text-center text-xs text-[#8E8E98]">
                  Для этого фильма не указан TMDB ID. Укажите TMDB ID в админ-панели.
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 text-[11px] text-[#8E8E98]">
              <p className="inline-flex items-center gap-2">
                <ShieldCheck
                  weight="fill"
                  className="h-4 w-4 text-[#E5A93C]"
                  aria-hidden="true"
                />
                Внешний плеер VidSrc подключён без рекламной обёртки; при необходимости переключите источник на Плеер 2.
              </p>
              <span>Если видео долго загружается, переключитесь на Плеер 2.</span>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
