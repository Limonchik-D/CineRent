"use client";

import {
  ArrowCounterClockwise,
  SlidersHorizontal,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatedBackground } from "@/components/ui/animated-background";
import { CinemaSelect } from "@/components/ui/cinema-select";
import { HaloSearchInput } from "@/components/ui/halo-search";
import { moviesApi } from "@/lib/api/endpoints";
import { MovieCard, MovieCardSkeleton } from "./movie-card";

function CatalogSearchField({
  initialQuery,
  onSearch,
}: {
  initialQuery: string;
  onSearch: (q: string | null) => void;
}) {
  const [queryText, setQueryText] = useState(initialQuery);

  useEffect(() => {
    const trimmed = queryText.trim();
    if (trimmed === initialQuery.trim()) return;
    const timer = setTimeout(() => {
      onSearch(trimmed || null);
    }, 380);
    return () => clearTimeout(timer);
  }, [queryText, initialQuery, onSearch]);

  return (
    <HaloSearchInput
      id="catalog-search"
      aria-label="Поиск по названию, режиссёру или актёру"
      className="max-w-full"
      value={queryText}
      onChange={(e) => setQueryText(e.target.value)}
      onClear={() => {
        setQueryText("");
        onSearch(null);
      }}
      placeholder="Найти фильм, режиссёра или актёра..."
    />
  );
}

export function CatalogView() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const search = searchParams.get("q") ?? "";
  const genreIdsParam = searchParams
    .getAll("genreIds")
    .map(Number)
    .filter(Boolean);
  const yearFrom = searchParams.get("yearFrom")
    ? Number(searchParams.get("yearFrom"))
    : undefined;
  const minRating = searchParams.get("minRating")
    ? Number(searchParams.get("minRating"))
    : undefined;
  const durationBucket = searchParams.get("durationBucket") ?? "";
  const sortBy = searchParams.get("sortBy") ?? "popular";
  const page = Math.max(1, Number(searchParams.get("page") ?? "1"));

  const hasActiveFilter = Boolean(
    search ||
      genreIdsParam.length > 0 ||
      yearFrom ||
      minRating ||
      durationBucket
  );

  const updateParam = useCallback(
    (key: string, value: string | null) => {
      const next = new URLSearchParams(searchParams.toString());
      if (!value) {
        next.delete(key);
      } else {
        next.set(key, value);
      }
      if (key !== "page") {
        next.delete("page");
      }
      router.replace(`/catalog?${next.toString()}`, { scroll: false });
    },
    [router, searchParams]
  );

  const { data: genres } = useQuery({
    queryKey: ["genres"],
    queryFn: () => moviesApi.getGenres(),
  });

  const { data: result, isLoading } = useQuery({
    queryKey: [
      "catalog-movies",
      search,
      genreIdsParam,
      yearFrom,
      minRating,
      durationBucket,
      sortBy,
      page,
    ],
    queryFn: () =>
      moviesApi.getMovies({
        search: search || undefined,
        genreIds: genreIdsParam.length ? genreIdsParam : undefined,
        yearFrom,
        minRating,
        durationBucket: durationBucket || undefined,
        sortBy,
        page,
        pageSize: 15,
      }),
  });

  const totalPages = result
    ? Math.max(1, Math.ceil(result.totalCount / result.pageSize))
    : 1;

  const genreItems = useMemo(
    () => [
      { value: "", label: "Все жанры" },
      ...(genres ?? []).map((g) => ({ value: String(g.id), label: g.name })),
    ],
    [genres]
  );

  const yearItems = [
    { value: "", label: "Любой год" },
    { value: "2023", label: "С 2023 года" },
    { value: "2018", label: "С 2018 года" },
    { value: "2010", label: "С 2010 года" },
  ];

  const ratingItems = [
    { value: "", label: "Любой рейтинг" },
    { value: "8.5", label: "Рейтинг от 8.5" },
    { value: "8", label: "Рейтинг от 8.0" },
    { value: "7", label: "Рейтинг от 7.0" },
  ];

  const durationItems = [
    { value: "", label: "Любое время" },
    { value: "short", label: "До 90 мин" },
    { value: "medium", label: "90–150 мин" },
    { value: "long", label: "Более 150 мин" },
  ];

  const sortOptions = [
    { value: "popular", label: "Популярные" },
    { value: "rating", label: "Высокий рейтинг" },
    { value: "newest", label: "Сначала новые" },
    { value: "price_asc", label: "Дешевле" },
    { value: "price_desc", label: "Дороже" },
  ];

  return (
    <div className="mx-auto w-[min(100%-32px,1360px)] pb-24">
      <nav aria-label="Навигация" className="py-6 text-xs text-[#8E8E98]">
        <Link href="/" className="font-medium text-[#F5F5F7] hover:text-[#E5A93C]">
          Главная
        </Link>{" "}
        <span className="mx-1.5 text-white/20">/</span>
        <span>Каталог</span>
      </nav>

      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F5F5F7] sm:text-5xl">
            Каталог фильмов
          </h1>
          <p className="mt-2 text-xs text-[#8E8E98]">
            Подбор по жанру, году выхода, оценкам зрителей и длительности
          </p>
        </div>

        <span className="w-fit rounded-full border border-white/[0.08] bg-[#121216] px-3.5 py-1.5 font-mono text-xs text-[#8E8E98] tabular-nums">
          Фильмов:{" "}
          <strong className="font-semibold text-[#F5F5F7]">
            {result?.totalCount ?? 0}
          </strong>
        </span>
      </div>

      {/* Animated Search + Cult UI HaloSelect Filter Panel */}
      <search className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#121216]/90 p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex-1">
            <CatalogSearchField
              initialQuery={search}
              onSearch={(q) => updateParam("q", q)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-full border border-white/[0.08] bg-[#08080A] p-1">
            <AnimatedBackground
              value={sortBy}
              onValueChange={(v) => {
                if (v) updateParam("sortBy", v);
              }}
              className="rounded-full bg-[#E5A93C]"
              transition={{ type: "spring", bounce: 0.18, duration: 0.3 }}
            >
              {sortOptions.map((opt) => (
                <button
                  key={opt.value}
                  data-id={opt.value}
                  type="button"
                  className={`cursor-pointer whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                    sortBy === opt.value
                      ? "font-semibold text-[#08080A]"
                      : "text-[#8E8E98] hover:text-[#F5F5F7]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </AnimatedBackground>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-white/[0.06] pt-3.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap text-[#8E8E98]">
            <SlidersHorizontal size={14} weight="regular" aria-hidden="true" />
            Фильтры:
          </span>

          <CinemaSelect
            id="filter-genre"
            ariaLabel="Жанр"
            placeholder="Все жанры"
            items={genreItems}
            value={genreIdsParam[0] ? String(genreIdsParam[0]) : ""}
            onChange={(val) => updateParam("genreIds", val || null)}
          />

          <CinemaSelect
            id="filter-year"
            ariaLabel="Год выпуска"
            placeholder="Любой год"
            items={yearItems}
            value={yearFrom ? String(yearFrom) : ""}
            onChange={(val) => updateParam("yearFrom", val || null)}
          />

          <CinemaSelect
            id="filter-rating"
            ariaLabel="Минимальный рейтинг"
            placeholder="Любой рейтинг"
            items={ratingItems}
            value={minRating ? String(minRating) : ""}
            onChange={(val) => updateParam("minRating", val || null)}
          />

          <CinemaSelect
            id="filter-duration"
            ariaLabel="Длительность"
            placeholder="Любое время"
            items={durationItems}
            value={durationBucket}
            onChange={(val) => updateParam("durationBucket", val || null)}
          />

          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => router.push("/catalog")}
              className="ml-auto inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#E5A93C]/35 bg-[#E5A93C]/10 px-3.5 text-xs font-medium whitespace-nowrap text-[#E5A93C] transition-colors hover:bg-[#E5A93C]/20"
            >
              <ArrowCounterClockwise size={13} weight="regular" aria-hidden="true" />
              Сбросить
            </button>
          )}
        </div>
      </search>

      <div className="my-5 flex items-center justify-between text-xs text-[#8E8E98]">
        <p className="font-mono text-[11px] tabular-nums">
          Показано {result?.items.length ?? 0} из {result?.totalCount ?? 0}
        </p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, idx) => (
            <MovieCardSkeleton key={idx} />
          ))}
        </div>
      ) : result && result.items.length > 0 ? (
        <>
          <div className="grid grid-cols-2 items-stretch gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {result.items.map((movie) => (
              <MovieCard key={movie.id} movie={movie} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-2">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => updateParam("page", String(p))}
                  className={`h-9 min-w-9 cursor-pointer rounded-full border px-3 font-mono text-xs font-medium tabular-nums ${
                    p === page
                      ? "border-[#E5A93C] bg-[#E5A93C] text-[#08080A]"
                      : "border-white/10 bg-[#121216] text-[#F5F5F7] hover:bg-[#1A1A20]"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="rounded-2xl border border-white/[0.08] bg-[#121216] py-16 text-center">
          <p className="font-display text-xl text-[#F5F5F7]">
            Подходящих фильмов нет
          </p>
          <p className="mt-2 text-xs text-[#8E8E98]">
            Измените параметры поиска или сбросьте фильтры.
          </p>
          <button
            type="button"
            onClick={() => router.push("/catalog")}
            className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#08080A]"
          >
            Сбросить фильтры
          </button>
        </div>
      )}
    </div>
  );
}
