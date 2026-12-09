"use client";

import { ArrowUpRight, Play, Star } from "@phosphor-icons/react";
import { motion } from "motion/react";
import Link from "next/link";
import { MagicCard } from "@/components/ui/magic-card";
import { Skeleton } from "@/components/ui/skeleton";
import type { MovieListItemDto } from "@/lib/types/api";
import { formatDuration, formatRub } from "@/lib/utils/format";

export function MovieCard({
  movie,
  badgeText,
}: {
  movie: MovieListItemDto;
  badgeText?: string;
}) {
  const mainGenre = movie.genres[0]?.name ?? "Кино";
  const posterSrc = movie.posterUrl || "/posters/default.svg";

  return (
    <article className="group flex h-full flex-col">
      <Link href={`/movies/${movie.slug}`} className="block h-full focus:outline-none">
        <MagicCard
          className="flex h-full flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121216] transition-colors duration-200 group-hover:border-[#E5A93C]/40"
          gradientSize={180}
          gradientColor="rgba(229, 169, 60, 0.14)"
          gradientFrom="#E5A93C"
          gradientTo="#9E6F1F"
        >
          {/* Compact Poster Area */}
          <div className="relative aspect-[3/4] shrink-0 overflow-hidden rounded-t-2xl bg-[#0D0D11]">
            <img
              src={posterSrc}
              alt={`Постер фильма «${movie.title}»`}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
            />

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#121216] via-transparent to-black/30 opacity-85"
            />

            {/* Animated Floating Star Pill */}
            <motion.span
              whileHover={{ scale: 1.08 }}
              transition={{ type: "spring", stiffness: 450, damping: 24 }}
              className="absolute top-2 right-2 z-10 inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#08080A]/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#F5F5F7] backdrop-blur-md tabular-nums transition-transform duration-200 group-hover:scale-105 group-hover:border-[#E5A93C]/50"
            >
              <Star
                size={11}
                weight="fill"
                className="text-[#E5A93C] transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110"
                aria-hidden="true"
              />
              {movie.averageRating.toFixed(1)}
            </motion.span>

            {badgeText && (
              <span className="absolute top-2 left-2 z-10 rounded-full bg-[#E5A93C] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#08080A]">
                {badgeText}
              </span>
            )}
          </div>

          {/* Animated Compact Uniform Bottom Panel */}
          <div className="relative flex flex-1 flex-col gap-1.5 rounded-b-2xl bg-[#121216]/95 px-2.5 pt-2 pb-2.5 sm:px-3">
            <h3 className="line-clamp-1 text-[13px] font-semibold leading-snug text-[#F5F5F7] transition-colors group-hover:text-[#E5A93C]">
              {movie.title}
            </h3>

            <div className="flex flex-nowrap items-center gap-1 overflow-hidden font-mono text-[10px] whitespace-nowrap text-[#8E8E98] tabular-nums">
              <span className="shrink-0 rounded-full bg-white/[0.06] px-1.5 py-0.5 text-[#D4D4DC]">
                {movie.releaseYear}
              </span>
              <span className="min-w-0 truncate rounded-full bg-white/[0.06] px-1.5 py-0.5">
                {mainGenre}
              </span>
              <span className="ml-auto hidden shrink-0 text-[10px] text-[#8E8E98] sm:inline">
                {formatDuration(movie.durationMinutes)}
              </span>
            </div>

            {/* Hover Animated Price / CTA Drawer */}
            <div className="relative mt-auto flex items-center justify-between border-t border-white/[0.06] pt-2 font-mono text-[11px] whitespace-nowrap tabular-nums">
              <span className="text-[#8E8E98]">
                <strong className="font-semibold text-[#F5F5F7]">
                  {formatRub(movie.rentalPrice)}
                </strong>
              </span>

              <span className="inline-flex items-center gap-1 rounded-full bg-[#E5A93C]/12 px-2 py-0.5 text-[10px] font-semibold text-[#E5A93C] transition-all duration-200 group-hover:bg-[#E5A93C] group-hover:text-[#08080A]">
                Открыть
                <ArrowUpRight
                  size={11}
                  weight="bold"
                  className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </span>
            </div>
          </div>
        </MagicCard>
      </Link>
    </article>
  );
}

export function PremiereWideCard({ movie }: { movie: MovieListItemDto }) {
  const posterSrc = movie.posterUrl || "/posters/default.svg";
  const mainGenre = movie.genres[0]?.name ?? "Премьера";

  return (
    <Link
      href={`/movies/${movie.slug}`}
      className="group relative block aspect-[16/9] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121216] transition-colors hover:border-[#E5A93C]/50"
    >
      <img
        src={posterSrc}
        alt={movie.title}
        loading="lazy"
        className="h-full w-full object-cover object-center opacity-75 transition-transform duration-500 ease-out group-hover:scale-[1.04] group-hover:opacity-90"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#08080A] via-[#08080A]/45 to-transparent"
      />
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-4 sm:p-5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-mono text-[10px] tabular-nums">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#08080A]/80 px-2 py-0.5 font-semibold text-[#E5A93C] backdrop-blur">
              <Star size={10} weight="fill" aria-hidden="true" />
              {movie.averageRating.toFixed(1)}
            </span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[#F5F5F7] backdrop-blur">
              {movie.releaseYear}
            </span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[#D4D4DC] backdrop-blur">
              {mainGenre}
            </span>
          </div>
          <h3 className="font-display mt-2 truncate text-base font-semibold text-[#F5F5F7] sm:text-lg">
            {movie.title}
          </h3>
          <p className="mt-1 font-mono text-[11px] text-[#8E8E98] tabular-nums">
            Прокат {formatRub(movie.rentalPrice)}
          </p>
        </div>

        <span
          aria-hidden="true"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-[#F5F5F7] backdrop-blur-md transition-all duration-200 group-hover:scale-105 group-hover:bg-[#E5A93C] group-hover:text-[#08080A]"
        >
          <Play size={16} weight="fill" />
        </span>
      </div>
    </Link>
  );
}

export function MovieCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.06] bg-[#121216]">
      <Skeleton className="aspect-[3/4] w-full rounded-none bg-[#18181E]" />
      <div className="space-y-2 p-3">
        <Skeleton className="h-3.5 w-3/4 bg-[#18181E]" />
        <Skeleton className="h-3 w-1/2 bg-[#18181E]" />
        <Skeleton className="h-3 w-full bg-[#18181E]" />
      </div>
    </div>
  );
}
