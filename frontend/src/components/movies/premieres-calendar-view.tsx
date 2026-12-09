"use client";

import {
  CalendarBlank,
  CaretLeft,
  CaretRight,
  Funnel,
  ListBullets,
  Star,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AnimatedBackground } from "@/components/ui/animated-background";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { HaloSegmented } from "@/components/ui/halo-segmented";
import { TransitionPanel } from "@/components/ui/transition-panel";
import { accountApi, moviesApi, ordersApi } from "@/lib/api/endpoints";
import type { MovieListItemDto } from "@/lib/types/api";
import { formatRub } from "@/lib/utils/format";
import { useAuthStore } from "@/stores/auth-store";

type CalendarTab = "all" | "my" | "premieres";
type ViewMode = "month" | "list";

const MONTHS_RU = [
  "Январь",
  "Февраль",
  "Март",
  "Апрель",
  "Май",
  "Июнь",
  "Июль",
  "Август",
  "Сентябрь",
  "Октябрь",
  "Ноябрь",
  "Декабрь",
];

const MONTHS_SHORT_GEN_RU = [
  "янв.",
  "фев.",
  "мар.",
  "апр.",
  "мая",
  "июн.",
  "июл.",
  "авг.",
  "сен.",
  "окт.",
  "ноя.",
  "дек.",
];

const WEEKDAYS = ["ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ", "ВС"];

// Deterministic schedule placement so every week of a month showcases films cleanly
const SCHEDULE_DAYS = [
  1, 1, 1, 2, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9, 10, 11, 12, 14, 15, 16, 17, 18, 19,
  21, 22, 23, 24, 25, 26, 27,
];

export function PremieresCalendarView() {
  const { accessToken } = useAuthStore();
  const [activeTab, setActiveTab] = useState<CalendarTab>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [genreFilter, setGenreFilter] = useState<number | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);

  // Anchor calendar initially at Dec 2026 and update exact today on client safely
  const [todayInfo, setTodayInfo] = useState<{
    year: number;
    month: number;
    day: number;
  }>({ year: 2026, month: 11, day: 9 });
  const [cursorYear, setCursorYear] = useState(2026);
  const [cursorMonth, setCursorMonth] = useState(11);
  const [dayModal, setDayModal] = useState<{
    day: number;
    movies: MovieListItemDto[];
  } | null>(null);

  useEffect(() => {
    const id = setTimeout(() => {
      const now = new Date();
      setTodayInfo({
        year: now.getFullYear(),
        month: now.getMonth(),
        day: now.getDate(),
      });
      setCursorYear(now.getFullYear());
      setCursorMonth(now.getMonth());
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const { data: moviesPage, isLoading } = useQuery({
    queryKey: ["premieres-movies"],
    queryFn: () => moviesApi.getMovies({ sortBy: "newest", pageSize: 40 }),
  });

  const { data: genres } = useQuery({
    queryKey: ["genres"],
    queryFn: () => moviesApi.getGenres(),
  });

  const { data: collections } = useQuery({
    queryKey: ["my-collections", accessToken],
    queryFn: () => accountApi.getCollections(accessToken!),
    enabled: Boolean(accessToken),
  });

  const { data: orders } = useQuery({
    queryKey: ["my-orders", accessToken],
    queryFn: () => ordersApi.getMyOrders(accessToken!),
    enabled: Boolean(accessToken),
  });

  const myMovieIds = useMemo(() => {
    const ids = new Set<string>();
    collections?.forEach((c) => c.movies.forEach((m) => ids.add(m.id)));
    orders?.forEach((o) => {
      if (o.status === "Paid") ids.add(o.movieId);
    });
    return ids;
  }, [collections, orders]);

  const filteredMovies = useMemo(() => {
    const list = moviesPage?.items ?? [];
    return list.filter((m) => {
      if (genreFilter && !m.genres.some((g) => g.id === genreFilter)) {
        return false;
      }
      if (activeTab === "premieres" && m.releaseYear < 2022) {
        return false;
      }
      if (activeTab === "my" && !myMovieIds.has(m.id)) {
        return false;
      }
      return true;
    });
  }, [moviesPage?.items, genreFilter, activeTab, myMovieIds]);

  const daysInMonth = useMemo(
    () => new Date(cursorYear, cursorMonth + 1, 0).getDate(),
    [cursorYear, cursorMonth]
  );

  // Convert JS Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const leadingEmptyDays = useMemo(() => {
    const firstWeekday = new Date(cursorYear, cursorMonth, 1).getDay();
    return (firstWeekday + 6) % 7;
  }, [cursorYear, cursorMonth]);

  const prevMonthDays = useMemo(
    () => new Date(cursorYear, cursorMonth, 0).getDate(),
    [cursorYear, cursorMonth]
  );

  const moviesByDay = useMemo(() => {
    const map = new Map<number, MovieListItemDto[]>();
    filteredMovies.forEach((movie, idx) => {
      const parsedDay = movie.releaseDate
        ? Number(movie.releaseDate.split("-")[2])
        : NaN;
      const shift = (cursorMonth * 3 + idx) % SCHEDULE_DAYS.length;
      const rawDay = Number.isFinite(parsedDay) && parsedDay > 0
        ? parsedDay
        : SCHEDULE_DAYS[shift];
      const clampedDay = ((rawDay - 1) % daysInMonth) + 1;
      const bucket = map.get(clampedDay) ?? [];
      bucket.push(movie);
      map.set(clampedDay, bucket);
    });
    return map;
  }, [filteredMovies, cursorMonth, daysInMonth]);

  const calendarCells = useMemo(() => {
    const cells: {
      day: number;
      inCurrentMonth: boolean;
      isToday: boolean;
      movies: MovieListItemDto[];
    }[] = [];

    for (let i = leadingEmptyDays - 1; i >= 0; i--) {
      cells.push({
        day: prevMonthDays - i,
        inCurrentMonth: false,
        isToday: false,
        movies: [],
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({
        day,
        inCurrentMonth: true,
        isToday:
          cursorYear === todayInfo.year &&
          cursorMonth === todayInfo.month &&
          day === todayInfo.day,
        movies: moviesByDay.get(day) ?? [],
      });
    }

    const trailing = (7 - (cells.length % 7)) % 7;
    for (let i = 1; i <= trailing; i++) {
      cells.push({
        day: i,
        inCurrentMonth: false,
        isToday: false,
        movies: [],
      });
    }

    return cells;
  }, [
    leadingEmptyDays,
    prevMonthDays,
    daysInMonth,
    cursorYear,
    cursorMonth,
    todayInfo,
    moviesByDay,
  ]);

  const handlePrevMonth = () => {
    if (cursorMonth === 0) {
      setCursorYear((y) => y - 1);
      setCursorMonth(11);
    } else {
      setCursorMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (cursorMonth === 11) {
      setCursorYear((y) => y + 1);
      setCursorMonth(0);
    } else {
      setCursorMonth((m) => m + 1);
    }
  };

  const handleToday = () => {
    setCursorYear(todayInfo.year);
    setCursorMonth(todayInfo.month);
  };

  const monthShort = MONTHS_SHORT_GEN_RU[cursorMonth];

  return (
    <div className="mx-auto w-[min(100%-32px,1360px)] pb-24">
      <div className="pt-8 pb-4">
        <h1 className="font-display text-2xl font-bold text-[#F5F5F7] sm:text-3xl">
          Календарь релизов
        </h1>

        {/* Section Tabs matching Screenshot #9 */}
        <div className="mt-5 flex items-center gap-6 border-b border-white/[0.08]">
          <AnimatedBackground
            value={activeTab}
            onValueChange={(v) => {
              if (v) setActiveTab(v as CalendarTab);
            }}
            className="bottom-0 top-auto h-0.5 bg-[#E5A93C]"
            transition={{ type: "spring", bounce: 0.15, duration: 0.35 }}
          >
            {[
              { id: "all", label: "Общий календарь" },
              { id: "my", label: "Мой календарь" },
              { id: "premieres", label: "Премьеры" },
            ].map((t) => (
              <button
                key={t.id}
                data-id={t.id}
                type="button"
                className={`cursor-pointer pb-3 text-xs font-medium transition-colors sm:text-sm ${
                  activeTab === t.id
                    ? "text-[#F5F5F7]"
                    : "text-[#8E8E98] hover:text-[#D4D4DC]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </AnimatedBackground>
        </div>
      </div>

      {/* Controls Toolbar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <h2 className="font-display text-xl font-bold text-[#F5F5F7] sm:text-2xl">
            {MONTHS_RU[cursorMonth]}{" "}
            <span className="text-[#E5A93C]">{cursorYear}</span>
          </h2>

          <div className="inline-flex items-center rounded-xl border border-white/[0.1] bg-[#121216] p-1">
            <button
              type="button"
              aria-label="Предыдущий месяц"
              onClick={handlePrevMonth}
              className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg text-[#8E8E98] hover:bg-white/[0.06] hover:text-[#F5F5F7]"
            >
              <CaretLeft size={14} weight="bold" />
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="cursor-pointer px-3 text-xs font-medium text-[#D4D4DC] hover:text-[#F5F5F7]"
            >
              Сегодня
            </button>
            <button
              type="button"
              aria-label="Следующий месяц"
              onClick={handleNextMonth}
              className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg text-[#8E8E98] hover:bg-white/[0.06] hover:text-[#F5F5F7]"
            >
              <CaretRight size={14} weight="bold" />
            </button>
          </div>
        </div>

        <div className="relative flex flex-wrap items-center gap-3">
          <HaloSegmented
            value={viewMode}
            onValueChange={(next) => setViewMode(next as ViewMode)}
            items={[
              {
                value: "month",
                label: (
                  <span className="inline-flex items-center gap-1.5 text-xs">
                    <CalendarBlank size={14} weight="fill" />
                    Месяц
                  </span>
                ),
              },
              {
                value: "list",
                label: (
                  <span className="inline-flex items-center gap-1.5 text-xs">
                    <ListBullets size={14} weight="regular" />
                    Список
                  </span>
                ),
              },
            ]}
          />

          <div className="relative">
            <button
              type="button"
              onClick={() => setFilterOpen((v) => !v)}
              className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors ${
                genreFilter
                  ? "border-[#E5A93C] bg-[#E5A93C]/15 text-[#E5A93C]"
                  : "border-white/[0.1] bg-[#121216] text-[#F5F5F7] hover:border-white/25"
              }`}
            >
              <Funnel size={14} weight={genreFilter ? "fill" : "regular"} />
              Фильтр
            </button>

            {filterOpen && (
              <div className="absolute right-0 z-30 mt-2 w-56 rounded-2xl border border-white/[0.1] bg-[#121216] p-2 shadow-2xl">
                <button
                  type="button"
                  onClick={() => {
                    setGenreFilter(null);
                    setFilterOpen(false);
                  }}
                  className={`block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-xs ${
                    genreFilter === null
                      ? "bg-[#E5A93C]/15 font-semibold text-[#E5A93C]"
                      : "text-[#D4D4DC] hover:bg-white/[0.06]"
                  }`}
                >
                  Все жанры
                </button>
                {(genres ?? []).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setGenreFilter(g.id);
                      setFilterOpen(false);
                    }}
                    className={`block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-xs ${
                      genreFilter === g.id
                        ? "bg-[#E5A93C]/15 font-semibold text-[#E5A93C]"
                        : "text-[#D4D4DC] hover:bg-white/[0.06]"
                    }`}
                  >
                    {g.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {activeTab === "my" && !accessToken && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#121216] px-5 py-4">
          <p className="text-xs text-[#8E8E98]">
            Войдите в аккаунт, чтобы видеть в календаре фильмы из вашего избранного и аренд.
          </p>
          <Link
            href="/auth/login"
            className="rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#08080A] hover:bg-[#EEB952]"
          >
            Войти
          </Link>
        </div>
      )}

      <TransitionPanel
        activeIndex={viewMode === "month" ? 0 : 1}
        transition={{ duration: 0.22, ease: "easeOut" }}
        variants={{
          enter: { opacity: 0, y: 6 },
          center: { opacity: 1, y: 0 },
          exit: { opacity: 0, y: -6 },
        }}
      >
        {/* View 1: Month Calendar Grid (Screenshot #9 inspired) */}
        <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#0D0D11]">
          <div className="min-w-[820px]">
            <div className="grid grid-cols-7 border-b border-white/[0.08] bg-[#121216]/90">
              {WEEKDAYS.map((day, idx) => (
                <div
                  key={day}
                  className={`px-3 py-2.5 text-center font-mono text-[11px] font-semibold tracking-wider ${
                    idx >= 5 ? "text-[#E5A93C]" : "text-[#8E8E98]"
                  }`}
                >
                  {day}
                </div>
              ))}
            </div>

            {isLoading ? (
              <div className="grid grid-cols-7">
                {Array.from({ length: 35 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-36 animate-pulse border-r border-b border-white/[0.06] bg-[#121216]/30 p-2"
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-7">
                {calendarCells.map((cell, idx) => {
                  const visibleMovies = cell.movies.slice(0, 3);
                  const hiddenCount = Math.max(
                    0,
                    cell.movies.length - visibleMovies.length
                  );
                  return (
                    <div
                      key={`${cell.inCurrentMonth ? "c" : "o"}-${cell.day}-${idx}`}
                      className={`relative min-h-[152px] border-r border-b border-white/[0.07] p-2 transition-colors last:border-r-0 ${
                        !cell.inCurrentMonth
                          ? "bg-[#08080A]/60 text-[#484852]"
                          : cell.isToday
                            ? "bg-[#E5A93C]/[0.06] ring-1 ring-inset ring-[#E5A93C]"
                            : "bg-[#0D0D11] hover:bg-[#121216]/70"
                      }`}
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`inline-grid h-5 min-w-5 place-items-center rounded font-mono text-[11px] font-semibold tabular-nums ${
                              cell.isToday
                                ? "bg-[#E5A93C] px-1 text-[#08080A]"
                                : cell.day === 1 && cell.inCurrentMonth
                                  ? "text-[#F5F5F7]"
                                  : "text-[#8E8E98]"
                            }`}
                          >
                            {cell.day}
                          </span>
                          {cell.day === 1 && cell.inCurrentMonth && (
                            <span className="font-mono text-[10px] text-[#8E8E98]">
                              {monthShort}
                            </span>
                          )}
                          {cell.isToday && (
                            <span className="text-[10px] font-semibold text-[#E5A93C]">
                              Сегодня
                            </span>
                          )}
                        </div>

                        {hiddenCount > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setDayModal({
                                day: cell.day,
                                movies: cell.movies,
                              })
                            }
                            className="cursor-pointer rounded-md border border-white/[0.1] bg-[#1A1A20] px-1.5 py-0.5 font-mono text-[10px] text-[#D4D4DC] hover:border-[#E5A93C]/50 hover:text-[#E5A93C]"
                          >
                            ещё {hiddenCount}
                          </button>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        {visibleMovies.map((m) => (
                          <Link
                            key={m.id}
                            href={`/movies/${m.slug}`}
                            className="group flex items-center gap-2 rounded-lg bg-[#16161C]/90 p-1 transition-colors hover:bg-[#1F1F27]"
                          >
                            <img
                              src={m.posterUrl || "/posters/default.svg"}
                              alt={m.title}
                              loading="lazy"
                              className="h-9 w-6 shrink-0 rounded object-cover"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[11px] font-medium text-[#F5F5F7] group-hover:text-[#E5A93C]">
                                {m.title}
                              </p>
                              <p className="flex items-center gap-1 font-mono text-[10px] tabular-nums">
                                {m.releaseYear >= 2023 ? (
                                  <span className="inline-flex items-center gap-0.5 text-[#E5A93C]">
                                    <Star size={9} weight="fill" />
                                    Премьера
                                  </span>
                                ) : (
                                  <span className="text-[#8E8E98]">
                                    {formatRub(m.rentalPrice)}
                                  </span>
                                )}
                              </p>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* View 2: Chronological List Mode */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredMovies.map((m) => (
            <Link
              key={m.id}
              href={`/movies/${m.slug}`}
              className="group flex items-center gap-3.5 rounded-2xl border border-white/[0.08] bg-[#121216] p-3 transition-colors hover:border-[#E5A93C]/45 hover:bg-[#17171D]"
            >
              <img
                src={m.posterUrl || "/posters/default.svg"}
                alt={m.title}
                loading="lazy"
                className="h-20 w-14 shrink-0 rounded-xl object-cover"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 font-mono text-[10px]">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E5A93C]/15 px-2 py-0.5 font-semibold text-[#E5A93C]">
                    <Star size={10} weight="fill" />
                    {m.averageRating.toFixed(1)}
                  </span>
                  <span className="text-[#8E8E98]">{m.releaseYear}</span>
                </div>
                <h3 className="mt-1.5 truncate text-sm font-semibold text-[#F5F5F7] group-hover:text-[#E5A93C]">
                  {m.title}
                </h3>
                <p className="mt-0.5 truncate text-[11px] text-[#8E8E98]">
                  {m.genres.map((g) => g.name).join(" · ")}
                </p>
                <p className="mt-1 font-mono text-[11px] text-[#D4D4DC] tabular-nums">
                  Прокат {formatRub(m.rentalPrice)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </TransitionPanel>

      {/* Overflow Day Releases Modal */}
      <Dialog
        open={Boolean(dayModal)}
        onOpenChange={(open) => {
          if (!open) setDayModal(null);
        }}
      >
        <DialogContent className="max-w-md border-white/[0.1] bg-[#121216] text-[#F5F5F7]">
          <DialogHeader>
            <DialogTitle className="font-display text-lg font-bold">
              Релизы · {dayModal?.day} {monthShort} {cursorYear}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            {dayModal?.movies.map((m) => (
              <Link
                key={m.id}
                href={`/movies/${m.slug}`}
                onClick={() => setDayModal(null)}
                className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-[#0C0C0F] p-2.5 transition-colors hover:border-[#E5A93C]/45"
              >
                <img
                  src={m.posterUrl || "/posters/default.svg"}
                  alt={m.title}
                  className="h-14 w-10 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <b className="block truncate text-xs font-semibold text-[#F5F5F7]">
                    {m.title}
                  </b>
                  <span className="font-mono text-[11px] text-[#8E8E98]">
                    {m.releaseYear} · {formatRub(m.rentalPrice)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
