"use client";

import {
  ArrowRight,
  Clock,
  FilmStrip,
  Play,
  Star,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { AnimatedBackground } from "@/components/ui/animated-background";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNavigation,
} from "@/components/ui/carousel";
import { TextEffect } from "@/components/ui/text-effect";
import { moviesApi } from "@/lib/api/endpoints";
import { formatDuration, formatRub } from "@/lib/utils/format";
import { useAuthStore } from "@/stores/auth-store";
import {
  MovieCard,
  MovieCardSkeleton,
  PremiereWideCard,
} from "./movie-card";

export function HomeShowcase() {
  const accessToken = useAuthStore((s) => s.accessToken);

  const { data: recommendations, isLoading: loadingRecs } = useQuery({
    queryKey: ["recommendations", accessToken],
    queryFn: () => moviesApi.getRecommendations(accessToken),
  });

  const { data: newestPage, isLoading: loadingNewest } = useQuery({
    queryKey: ["movies-newest"],
    queryFn: () => moviesApi.getMovies({ sortBy: "newest", pageSize: 8 }),
  });

  const { data: genres } = useQuery({
    queryKey: ["genres"],
    queryFn: () => moviesApi.getGenres(),
  });

  const heroMovie = newestPage?.items?.[0] ?? recommendations?.[0];

  return (
    <div className="pb-24">
      {/* Full-bleed Widescreen Hero with seamless dissolve into #08080A */}
      <section className="relative flex min-h-[70vh] items-end overflow-hidden bg-[#08080A]">
        {heroMovie && (
          <img
            src={heroMovie.posterUrl || "/cinema-hero.png"}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover object-center opacity-40 blur-[2px]"
          />
        )}
        {/* Multi-directional vignette & bottom seamless melt (no bottom border!) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#08080A] via-[#08080A]/75 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08080A] via-[#08080A]/45 to-[#08080A]/40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-b from-transparent via-[#08080A]/85 to-[#08080A]"
        />

        <div className="relative z-10 mx-auto w-[min(100%-32px,1360px)] pt-24 pb-16">
          <div className="max-w-2xl">
            {/* Compact Dark Pill Badges (Screenshot #10 inspired) */}
            <div className="mb-4 flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className="rounded-full border border-[#E5A93C]/40 bg-[#E5A93C]/15 px-3 py-1 font-semibold text-[#E5A93C] backdrop-blur-md">
                4K · HDR
              </span>
              {heroMovie ? (
                <>
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.1] bg-[#18181D]/90 px-3 py-1 font-semibold text-[#F5F5F7] backdrop-blur-md">
                    <Star
                      size={12}
                      weight="fill"
                      className="text-[#E5A93C]"
                      aria-hidden="true"
                    />
                    {heroMovie.averageRating.toFixed(1)}
                  </span>
                  <span className="rounded-full border border-white/[0.1] bg-[#18181D]/90 px-3 py-1 font-semibold text-[#F5F5F7] backdrop-blur-md">
                    {heroMovie.ageRating}
                  </span>
                  <span className="rounded-full border border-white/[0.1] bg-[#18181D]/90 px-3 py-1 font-semibold text-[#F5F5F7] backdrop-blur-md">
                    {heroMovie.releaseYear}
                  </span>
                  <span className="rounded-full border border-white/[0.1] bg-[#18181D]/90 px-3 py-1 font-semibold text-[#F5F5F7] backdrop-blur-md">
                    {formatDuration(heroMovie.durationMinutes)}
                  </span>
                </>
              ) : (
                <span className="rounded-full bg-[#18181D] px-3 py-1 text-[#8E8E98]">
                  Прокат и покупка фильмов
                </span>
              )}
            </div>

            <h1 className="font-display text-3xl font-semibold leading-[1.06] text-[#F5F5F7] sm:text-5xl lg:text-6xl">
              <TextEffect per="word" preset="fade-in-blur">
                {heroMovie ? heroMovie.title : "Кино без подписки"}
              </TextEffect>
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#A1A1AE] sm:text-base">
              {heroMovie
                ? `${heroMovie.director}. В прокате на 48 часов от ${formatRub(heroMovie.rentalPrice)} или покупка в коллекцию.`
                : "Аренда фильмов на 48 часов и покупка в личную коллекцию в высоком качестве."}
            </p>

            {heroMovie && (
              <div className="mt-8">
                <Link
                  href={`/movies/${heroMovie.slug}`}
                  className="inline-flex h-12 items-center gap-2.5 rounded-xl bg-[#E5A93C] px-6 text-sm font-semibold text-[#08080A] shadow-lg shadow-[#E5A93C]/15 transition-all hover:bg-[#ebb754]"
                >
                  <Play size={18} weight="fill" aria-hidden="true" />
                  Взять в прокат — {formatRub(heroMovie.rentalPrice)}
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="relative z-10 mx-auto -mt-2 w-[min(100%-32px,1360px)]">
        {/* Animated Genre Pill Selector (No ugly scrollbar!) */}
        {genres && genres.length > 0 && (
          <nav
            aria-label="Жанры"
            className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/[0.08] bg-[#121216]/85 p-1.5 backdrop-blur-md"
          >
            <AnimatedBackground
              defaultValue="all"
              enableHover
              className="rounded-xl border border-[#E5A93C]/35 bg-[#1F1F26]"
              transition={{ type: "spring", bounce: 0.2, duration: 0.35 }}
            >
              {[
                <Link
                  key="all"
                  data-id="all"
                  href="/catalog"
                  className="rounded-xl px-3.5 py-2 text-xs font-medium text-[#F5F5F7] transition-colors"
                >
                  Все фильмы
                </Link>,
                ...genres.map((g) => (
                  <Link
                    key={g.id}
                    data-id={`genre-${g.id}`}
                    href={`/catalog?genreIds=${g.id}`}
                    className="rounded-xl px-3.5 py-2 text-xs font-medium text-[#A1A1AE] transition-colors hover:text-[#F5F5F7]"
                  >
                    {g.name}
                  </Link>
                )),
              ]}
            </AnimatedBackground>
          </nav>
        )}

        {/* Widescreen 16:9 Premieres Carousel */}
        <section className="pt-12">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#F5F5F7] sm:text-3xl">
                Премьеры
              </h2>
              <p className="mt-1 text-xs text-[#8E8E98]">
                Свежие релизы в качестве 4K и HDR
              </p>
            </div>
            <Link
              href="/premieres"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E5A93C] hover:underline"
            >
              Календарь премьер
              <ArrowRight size={14} weight="regular" aria-hidden="true" />
            </Link>
          </div>

          {loadingNewest ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="aspect-[16/9] animate-pulse rounded-2xl bg-[#121216]"
                />
              ))}
            </div>
          ) : (
            <div className="relative">
              <Carousel>
                <CarouselContent className="-ml-4">
                  {(newestPage?.items ?? []).map((movie) => (
                    <CarouselItem
                      key={movie.id}
                      className="basis-full pl-4 md:basis-1/2 lg:basis-1/3"
                    >
                      <PremiereWideCard movie={movie} />
                    </CarouselItem>
                  ))}
                </CarouselContent>
                <CarouselNavigation
                  alwaysShow
                  className="-top-12 right-0 left-auto w-fit justify-end gap-2"
                />
              </Carousel>
            </div>
          )}
        </section>

        {/* Compact Vertical Recommendations Grid */}
        <section className="pt-14">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#F5F5F7] sm:text-3xl">
                Рекомендуем посмотреть
              </h2>
              <p className="mt-1 text-xs text-[#8E8E98]">
                Подбор на основе жанров и рейтинга
              </p>
            </div>
            <Link
              href="/catalog"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8E8E98] hover:text-[#F5F5F7]"
            >
              Весь каталог
              <ArrowRight size={14} weight="regular" aria-hidden="true" />
            </Link>
          </div>

          {loadingRecs ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {Array.from({ length: 5 }).map((_, idx) => (
                <MovieCardSkeleton key={idx} />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 items-stretch gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {(recommendations ?? []).slice(0, 10).map((movie) => (
                <MovieCard key={movie.id} movie={movie} />
              ))}
            </div>
          )}
        </section>

        {/* Concise Rental Rules Strip */}
        <section
          aria-label="Условия проката"
          className="mt-16 grid gap-4 rounded-2xl border border-white/[0.08] bg-[#121216] p-6 md:grid-cols-3"
        >
          <div className="flex items-start gap-3">
            <FilmStrip
              size={20}
              weight="fill"
              className="mt-0.5 shrink-0 text-[#E5A93C]"
              aria-hidden="true"
            />
            <div>
              <h3 className="text-sm font-semibold text-[#F5F5F7]">
                Без подписки
              </h3>
              <p className="mt-1 text-xs text-[#8E8E98]">
                Оплата только за выбранный фильм.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Clock
              size={20}
              weight="fill"
              className="mt-0.5 shrink-0 text-[#E5A93C]"
              aria-hidden="true"
            />
            <div>
              <h3 className="text-sm font-semibold text-[#F5F5F7]">
                48 часов на просмотр
              </h3>
              <p className="mt-1 text-xs text-[#8E8E98]">
                Позиция паузы сохраняется между сеансами.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Play
              size={20}
              weight="fill"
              className="mt-0.5 shrink-0 text-[#E5A93C]"
              aria-hidden="true"
            />
            <div>
              <h3 className="text-sm font-semibold text-[#F5F5F7]">
                Покупка в коллекцию
              </h3>
              <p className="mt-1 text-xs text-[#8E8E98]">
                Постоянный доступ в разделе «Моё кино».
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
