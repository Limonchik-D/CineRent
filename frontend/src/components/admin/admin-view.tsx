"use client";

import {
  ChartBar,
  DownloadSimple,
  FilmStrip,
  Flag,
  MagicWand,
  Plus,
  ShieldWarning,
  Tag,
  Users,
} from "@phosphor-icons/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { AnimatedTabsBar } from "@/components/ui/animated-tabs-bar";
import { BorderBeam } from "@/components/ui/border-beam";
import { ConfirmDeleteButton } from "@/components/ui/confirm-delete-button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MagicCard } from "@/components/ui/magic-card";
import { NumberTicker } from "@/components/ui/number-ticker";
import { ApiError } from "@/lib/api/client";
import { adminApi, moviesApi } from "@/lib/api/endpoints";
import type {
  DiscountType,
  MovieListItemDto,
  TmdbSearchResultDto,
  UserRole,
} from "@/lib/types/api";
import { formatDateRu, formatRub } from "@/lib/utils/format";
import { useAuthStore } from "@/stores/auth-store";

export function AdminView() {
  const queryClient = useQueryClient();
  const { user, accessToken, hasHydrated } = useAuthStore();

  const [section, setSection] = useState("overview");
  const [movieModalOpen, setMovieModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [director, setDirector] = useState("");
  const [actorsStr, setActorsStr] = useState("");
  const [releaseYear, setReleaseYear] = useState(2025);
  const [durationMinutes, setDurationMinutes] = useState(120);
  const [ageRating, setAgeRating] = useState("16+");
  const [posterUrl, setPosterUrl] = useState("/posters/default.svg");
  const [backdropUrl, setBackdropUrl] = useState<string | null>(null);
  const [tmdbId, setTmdbId] = useState<number | null>(null);
  const [imdbId, setImdbId] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<"movie" | "tv">("movie");
  const [releaseDate, setReleaseDate] = useState<string | null>(null);
  const [seasonsCount, setSeasonsCount] = useState<number | null>(null);
  const [tmdbQuery, setTmdbQuery] = useState("");
  const [tmdbMatches, setTmdbMatches] = useState<TmdbSearchResultDto[]>([]);
  const [tmdbSearching, setTmdbSearching] = useState(false);
  const [lookingUpPoster, setLookingUpPoster] = useState(false);
  const [posterHint, setPosterHint] = useState<string | null>(null);
  const [rentalPrice, setRentalPrice] = useState(199);
  const [purchasePrice, setPurchasePrice] = useState(499);
  const [selectedGenres, setSelectedGenres] = useState<number[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  // Promo form
  const [promoCode, setPromoCode] = useState("");
  const [promoType, setPromoType] = useState<DiscountType>("Percent");
  const [promoValue, setPromoValue] = useState(15);
  const [promoMaxUses, setPromoMaxUses] = useState(100);

  const isStaff =
    Boolean(accessToken) &&
    (user?.role === "Admin" || user?.role === "Support");

  const { data: analytics } = useQuery({
    queryKey: ["admin-analytics", accessToken],
    queryFn: () => adminApi.getAnalytics(accessToken!),
    enabled: isStaff,
  });

  const { data: moviesPage } = useQuery({
    queryKey: ["admin-movies"],
    queryFn: () => moviesApi.getMovies({ pageSize: 60, sortBy: "newest" }),
    enabled: isStaff,
  });

  const { data: genres } = useQuery({
    queryKey: ["genres"],
    queryFn: () => moviesApi.getGenres(),
    enabled: isStaff,
  });

  const { data: promos } = useQuery({
    queryKey: ["admin-promos", accessToken],
    queryFn: () => adminApi.getPromoCodes(accessToken!),
    enabled: isStaff && user?.role === "Admin",
  });

  const { data: complaints } = useQuery({
    queryKey: ["admin-complaints", accessToken],
    queryFn: () => adminApi.getComplaints(accessToken!),
    enabled: isStaff,
  });

  const { data: users } = useQuery({
    queryKey: ["admin-users", accessToken],
    queryFn: () => adminApi.getUsers(accessToken!),
    enabled: isStaff && user?.role === "Admin",
  });

  if (!hasHydrated) {
    return (
      <div className="mx-auto w-[min(100%-32px,1240px)] py-16 text-xs text-[#8E8E98]">
        Проверка прав...
      </div>
    );
  }

  if (!isStaff || !accessToken) {
    return (
      <div className="mx-auto w-[min(100%-32px,1240px)] py-20 text-center">
        <ShieldWarning
          weight="fill"
          className="mx-auto h-10 w-10 text-[#E5A93C]"
          aria-hidden="true"
        />
        <h1 className="font-display mt-3 text-3xl font-bold text-[#F4F4F6]">
          Доступ только для администраторов
        </h1>
        <p className="mt-2 text-xs text-[#8E8E98]">
          Войдите под учётной записью администратора (
          <code className="font-mono text-[#D4D4DC]">admin@cinerent.local</code>
          ).
        </p>
        <Link
          href="/auth/login"
          className="mt-6 inline-flex rounded-lg bg-[#E5A93C] px-5 py-2.5 text-xs font-semibold text-[#08080A] hover:bg-[#EEB952]"
        >
          Войти
        </Link>
      </div>
    );
  }

  const openCreateMovie = () => {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setDirector("");
    setActorsStr("");
    setReleaseYear(2025);
    setDurationMinutes(120);
    setAgeRating("16+");
    setPosterUrl("/posters/default.svg");
    setBackdropUrl(null);
    setTmdbId(null);
    setImdbId(null);
    setMediaType("movie");
    setReleaseDate(null);
    setSeasonsCount(null);
    setTmdbQuery("");
    setTmdbMatches([]);
    setPosterHint(null);
    setRentalPrice(199);
    setPurchasePrice(499);
    setSelectedGenres(genres?.[0] ? [genres[0].id] : []);
    setMovieModalOpen(true);
  };

  const openEditMovie = async (item: MovieListItemDto) => {
    const full = await moviesApi.getBySlug(item.slug, accessToken);
    setEditingId(full.id);
    setTitle(full.title);
    setDescription(full.description);
    setDirector(full.director);
    setActorsStr(full.actors.join(", "));
    setReleaseYear(full.releaseYear);
    setDurationMinutes(full.durationMinutes);
    setAgeRating(full.ageRating);
    setPosterUrl(full.posterUrl);
    setBackdropUrl(full.backdropUrl ?? null);
    setTmdbId(full.tmdbId ?? null);
    setImdbId(full.imdbId ?? null);
    setMediaType(full.mediaType === "tv" ? "tv" : "movie");
    setReleaseDate(full.releaseDate ?? null);
    setSeasonsCount(full.seasonsCount ?? null);
    setTmdbQuery(full.title);
    setTmdbMatches([]);
    setPosterHint(null);
    setRentalPrice(full.rentalPrice);
    setPurchasePrice(full.purchasePrice);
    setSelectedGenres(full.genres.map((g) => g.id));
    setMovieModalOpen(true);
  };

  const handleLookupPoster = async () => {
    if (!title.trim()) {
      setPosterHint("Сначала введите название фильма.");
      return;
    }
    setLookingUpPoster(true);
    setPosterHint(null);
    try {
      const res = await adminApi.lookupPoster(title.trim(), accessToken);
      if (res.posterUrl) {
        setPosterUrl(res.posterUrl);
        setPosterHint("Постер найден через Wikipedia API.");
      } else {
        setPosterHint("Не удалось найти постер — введите URL вручную.");
      }
    } catch {
      setPosterHint("Ошибка поиска постера.");
    } finally {
      setLookingUpPoster(false);
    }
  };

  const handleSearchTmdb = async () => {
    const q = (tmdbQuery || title).trim();
    if (q.length < 2) {
      setPosterHint("Введите минимум 2 символа для поиска в TMDB.");
      return;
    }
    setTmdbSearching(true);
    setPosterHint(null);
    try {
      const results = await adminApi.searchTmdb(q, accessToken);
      setTmdbMatches(results);
      if (results.length === 0) {
        setPosterHint("В TMDB ничего не найдено (либо не задан токен на сервере).");
      }
    } catch {
      setPosterHint("Ошибка поиска TMDB.");
    } finally {
      setTmdbSearching(false);
    }
  };

  const handleApplyTmdb = async (item: TmdbSearchResultDto) => {
    try {
      const det = await adminApi.getTmdbDetails(
        item.mediaType,
        item.tmdbId,
        accessToken
      );
      setTitle(det.title);
      if (det.overview) setDescription(det.overview);
      setDirector(det.director);
      setActorsStr(det.actors.join(", "));
      setReleaseYear(det.releaseYear);
      setReleaseDate(det.releaseDate);
      setDurationMinutes(det.durationMinutes);
      setAgeRating(det.ageRating);
      if (det.posterUrl) setPosterUrl(det.posterUrl);
      setBackdropUrl(det.backdropUrl);
      setTmdbId(det.tmdbId);
      setImdbId(det.imdbId);
      setMediaType(det.mediaType === "tv" ? "tv" : "movie");
      setSeasonsCount(det.seasonsCount);
      setTmdbMatches([]);
      setPosterHint(`Загружено из TMDB (${det.mediaType.toUpperCase()} #${det.tmdbId}).`);
    } catch {
      setPosterHint("Не удалось загрузить детали из TMDB.");
    }
  };

  const handleSaveMovie = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const payload = {
      title,
      description,
      director,
      actors: actorsStr
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      releaseYear,
      durationMinutes,
      ageRating,
      posterUrl,
      backdropUrl,
      trailerUrl: null,
      videoAssetKey: "sample.mp4",
      tmdbId,
      imdbId,
      mediaType,
      releaseDate,
      seasonsCount,
      rentalPrice,
      purchasePrice,
      rentalDurationHours: 48,
      genreIds: selectedGenres.length
        ? selectedGenres
        : genres?.[0]
          ? [genres[0].id]
          : [],
      isPublished: true,
    };

    try {
      if (editingId) {
        await adminApi.updateMovie(editingId, payload, accessToken);
        setNotice("Фильм обновлён.");
      } else {
        await adminApi.createMovie(payload, accessToken);
        setNotice("Фильм добавлен.");
      }
      setMovieModalOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["admin-movies"] });
      await queryClient.invalidateQueries({ queryKey: ["catalog-movies"] });
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : "Ошибка сохранения.");
    }
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      await adminApi.createPromoCode(
        {
          code: promoCode,
          discountType: promoType,
          discountValue: promoValue,
          minOrderAmount: 0,
          maxUses: promoMaxUses,
          validFromUtc: new Date().toISOString(),
          validUntilUtc: new Date(
            Date.now() + 30 * 24 * 60 * 60 * 1000
          ).toISOString(),
          isActive: true,
        },
        accessToken
      );
      setPromoCode("");
      setNotice("Промокод создан.");
      await queryClient.invalidateQueries({ queryKey: ["admin-promos"] });
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : "Ошибка создания.");
    }
  };

  const maxDailyRev = Math.max(
    1,
    ...(analytics?.dailyBreakdown.map((d) => d.revenue) ?? [1])
  );

  return (
    <div className="mx-auto w-[min(100%-32px,1240px)] pb-24">
      <nav aria-label="Навигация" className="py-6 text-xs text-[#8E8E98]">
        <Link href="/" className="hover:text-[#F4F4F6]">
          Главная
        </Link>{" "}
        <span className="mx-1.5 text-white/20">/</span>
        <span className="text-[#F4F4F6]">Управление</span>
      </nav>

      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#F4F4F6] sm:text-5xl">
            Админ-панель
          </h1>
          <p className="mt-1.5 text-xs text-[#8E8E98]">
            Каталог, промокоды, модерация отзывов и выручка
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => void adminApi.downloadAnalyticsCsv(accessToken)}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-white/[0.12] bg-[#121216] px-4 text-xs font-medium text-[#F4F4F6] hover:bg-white/[0.08]"
          >
            <DownloadSimple weight="regular" className="h-4 w-4" aria-hidden="true" />
            Экспорт CSV
          </button>
          <button
            type="button"
            onClick={openCreateMovie}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-[#E5A93C] px-4 text-xs font-semibold text-[#08080A] hover:bg-[#EEB952]"
          >
            <Plus weight="bold" className="h-4 w-4" aria-hidden="true" />
            Добавить фильм
          </button>
        </div>
      </div>

      <AnimatedTabsBar
        className="mb-8"
        activeId={section}
        onChange={setSection}
        tabs={[
          { id: "overview", label: "Аналитика", icon: ChartBar },
          { id: "movies", label: "Фильмы", icon: FilmStrip },
          { id: "promos", label: "Промокоды", icon: Tag },
          {
            id: "reports",
            label: "Модерация",
            icon: Flag,
            badge:
              complaints?.filter((c) => c.status === "Open").length ?? 0,
          },
          { id: "users", label: "Пользователи", icon: Users },
        ]}
      />

      {notice && (
        <p
          role="status"
          className="mb-6 rounded-lg border border-[#E5A93C]/30 bg-[#E5A93C]/10 px-4 py-2.5 text-xs text-[#E5A93C]"
        >
          {notice}
        </p>
      )}

      {/* Overview */}
      {section === "overview" && analytics && (
        <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MagicCard
              className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121216] p-5"
              gradientSize={180}
              gradientColor="rgba(229, 169, 60, 0.14)"
              gradientFrom="#E5A93C"
              gradientTo="#9E6F1F"
            >
              <BorderBeam
                size={90}
                duration={7}
                colorFrom="#E5A93C"
                colorTo="#F5D08A"
              />
              <small className="text-xs text-[#8E8E98]">Выручка</small>
              <strong className="font-mono mt-2 block text-3xl font-semibold text-[#F4F4F6] tabular-nums">
                <NumberTicker value={Math.round(analytics.totalRevenue)} /> ₽
              </strong>
            </MagicCard>
            <MagicCard
              className="rounded-2xl border border-white/[0.08] bg-[#121216] p-5"
              gradientSize={180}
              gradientColor="rgba(229, 169, 60, 0.12)"
              gradientFrom="#E5A93C"
              gradientTo="#9E6F1F"
            >
              <small className="text-xs text-[#8E8E98]">Аренды</small>
              <strong className="font-mono mt-2 block text-3xl font-semibold text-[#F4F4F6] tabular-nums">
                <NumberTicker value={analytics.totalRentals} />
              </strong>
            </MagicCard>
            <MagicCard
              className="rounded-2xl border border-white/[0.08] bg-[#121216] p-5"
              gradientSize={180}
              gradientColor="rgba(229, 169, 60, 0.12)"
              gradientFrom="#E5A93C"
              gradientTo="#9E6F1F"
            >
              <small className="text-xs text-[#8E8E98]">Покупки</small>
              <strong className="font-mono mt-2 block text-3xl font-semibold text-[#F4F4F6] tabular-nums">
                <NumberTicker value={analytics.totalPurchases} />
              </strong>
            </MagicCard>
            <MagicCard
              className="rounded-2xl border border-white/[0.08] bg-[#121216] p-5"
              gradientSize={180}
              gradientColor="rgba(229, 169, 60, 0.12)"
              gradientFrom="#E5A93C"
              gradientTo="#9E6F1F"
            >
              <small className="text-xs text-[#8E8E98]">Просмотры</small>
              <strong className="font-mono mt-2 block text-3xl font-semibold text-[#E5A93C] tabular-nums">
                <NumberTicker value={analytics.totalViews} />
              </strong>
            </MagicCard>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#121216] p-6">
            <h2 className="font-display text-lg font-bold text-[#F4F4F6]">
              Выручка по дням
            </h2>
            <div className="mt-6 flex h-44 items-end gap-3 border-b border-white/[0.08] pt-4">
              {analytics.dailyBreakdown.map((d, idx) => {
                const h = Math.max(8, Math.round((d.revenue / maxDailyRev) * 100));
                return (
                  <div
                    key={d.date}
                    className="group flex h-full flex-1 flex-col items-center justify-end gap-2"
                  >
                    <span className="font-mono text-[10px] text-[#8E8E98] transition-colors group-hover:text-[#E5A93C] tabular-nums">
                      {formatRub(d.revenue)}
                    </span>
                    <motion.div
                      initial={{ height: 0, opacity: 0.4 }}
                      animate={{ height: `${h}%`, opacity: 1 }}
                      transition={{
                        type: "spring",
                        stiffness: 240,
                        damping: 26,
                        delay: idx * 0.04,
                      }}
                      className="w-full max-w-12 rounded-t-md bg-gradient-to-t from-[#B46914] to-[#E5A93C] transition-opacity group-hover:brightness-110"
                    />
                    <span className="pb-2 font-mono text-[10px] text-[#8E8E98]">
                      {d.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#121216]">
            <table className="w-full border-collapse text-left text-xs">
              <caption className="sr-only">Топ фильмов по выручке</caption>
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#0C0C0F] font-mono text-[11px] text-[#8E8E98]">
                  <th scope="col" className="p-4 font-medium">
                    Фильм
                  </th>
                  <th scope="col" className="p-4 font-medium">
                    Аренды
                  </th>
                  <th scope="col" className="p-4 font-medium">
                    Покупки
                  </th>
                  <th scope="col" className="p-4 font-medium">
                    Просмотры
                  </th>
                  <th scope="col" className="p-4 font-medium">
                    Выручка
                  </th>
                </tr>
              </thead>
              <tbody>
                {analytics.topMovies.map((m) => (
                  <tr
                    key={m.movieId}
                    className="border-b border-white/[0.06] last:border-b-0"
                  >
                    <td className="p-4 font-medium text-[#F4F4F6]">
                      {m.title}
                    </td>
                    <td className="p-4 font-mono tabular-nums">
                      {m.rentalsCount}
                    </td>
                    <td className="p-4 font-mono tabular-nums">
                      {m.purchasesCount}
                    </td>
                    <td className="p-4 font-mono tabular-nums">
                      {m.viewsCount}
                    </td>
                    <td className="p-4 font-mono font-semibold text-[#E5A93C] tabular-nums">
                      {formatRub(m.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Movies CRUD */}
      {section === "movies" && (
        <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#121216]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] bg-[#0C0C0F] font-mono text-[11px] text-[#8E8E98]">
                <th scope="col" className="p-4 font-medium">
                  Фильм
                </th>
                <th scope="col" className="p-4 font-medium">
                  Год
                </th>
                <th scope="col" className="p-4 font-medium">
                  Рейтинг
                </th>
                <th scope="col" className="p-4 font-medium">
                  Аренда / Покупка
                </th>
                <th scope="col" className="p-4 font-medium">
                  Действия
                </th>
              </tr>
            </thead>
            <tbody>
              {(moviesPage?.items ?? []).map((m) => (
                <tr
                  key={m.id}
                  className="border-b border-white/[0.06] last:border-b-0"
                >
                  <td className="p-4">
                    <span className="font-medium text-[#F4F4F6]">
                      {m.title}
                    </span>
                    <span className="block text-[11px] text-[#8E8E98]">
                      {m.director}
                    </span>
                  </td>
                  <td className="p-4 font-mono tabular-nums">{m.releaseYear}</td>
                  <td className="p-4 font-mono text-[#E5A93C] tabular-nums">
                    ★ {m.averageRating.toFixed(1)}
                  </td>
                  <td className="p-4 font-mono tabular-nums">
                    {formatRub(m.rentalPrice)} / {formatRub(m.purchasePrice)}
                  </td>
                  <td className="flex items-center gap-2 p-4">
                    <button
                      type="button"
                      onClick={() => void openEditMovie(m)}
                      className="cursor-pointer rounded-lg border border-white/[0.12] bg-[#1A1A20] px-3 py-1.5 text-xs font-medium text-[#F4F4F6] hover:bg-white/[0.08]"
                    >
                      Изменить
                    </button>
                    <ConfirmDeleteButton
                      label="Удалить"
                      onConfirm={async () => {
                        await adminApi.deleteMovie(m.id, accessToken);
                        await queryClient.invalidateQueries({
                          queryKey: ["admin-movies"],
                        });
                      }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Promo Codes */}
      {section === "promos" && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreatePromo}
            className="grid gap-3 rounded-xl border border-white/[0.08] bg-[#121216] p-5 sm:grid-cols-5 sm:items-end"
          >
            <div>
              <label
                htmlFor="promo-code"
                className="mb-1 block text-xs font-medium text-[#D4D4DC]"
              >
                Код
              </label>
              <input
                id="promo-code"
                required
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                placeholder="WINTER25"
                className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3 font-mono text-xs uppercase text-[#F4F4F6] placeholder:text-[#666670]"
              />
            </div>
            <div>
              <label
                htmlFor="promo-type"
                className="mb-1 block text-xs font-medium text-[#D4D4DC]"
              >
                Тип
              </label>
              <select
                id="promo-type"
                value={promoType}
                onChange={(e) => setPromoType(e.target.value as DiscountType)}
                className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-2.5 text-xs text-[#F4F4F6]"
              >
                <option value="Percent">Процент (%)</option>
                <option value="Fixed">Фикс. сумма (₽)</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="promo-val"
                className="mb-1 block text-xs font-medium text-[#D4D4DC]"
              >
                Скидка
              </label>
              <input
                id="promo-val"
                type="number"
                min={1}
                value={promoValue}
                onChange={(e) => setPromoValue(Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3 font-mono text-xs text-[#F4F4F6]"
              />
            </div>
            <div>
              <label
                htmlFor="promo-uses"
                className="mb-1 block text-xs font-medium text-[#D4D4DC]"
              >
                Лимит
              </label>
              <input
                id="promo-uses"
                type="number"
                min={1}
                value={promoMaxUses}
                onChange={(e) => setPromoMaxUses(Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3 font-mono text-xs text-[#F4F4F6]"
              />
            </div>
            <button
              type="submit"
              className="h-10 cursor-pointer rounded-lg bg-[#E5A93C] px-4 text-xs font-semibold text-[#08080A] hover:bg-[#EEB952]"
            >
              Создать
            </button>
          </form>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(promos ?? []).map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-white/[0.08] bg-[#121216] p-4"
              >
                <div className="flex items-center justify-between">
                  <strong className="font-mono text-sm text-[#F4F4F6]">
                    {p.code}
                  </strong>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminApi.updatePromoCode(
                        p.id,
                        {
                          isActive: !p.isActive,
                          maxUses: p.maxUses,
                          validUntilUtc: p.validUntilUtc,
                        },
                        accessToken
                      );
                      await queryClient.invalidateQueries({
                        queryKey: ["admin-promos"],
                      });
                    }}
                    className={`cursor-pointer rounded px-2 py-0.5 text-[11px] font-medium ${
                      p.isActive
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-white/[0.06] text-[#8E8E98]"
                    }`}
                  >
                    {p.isActive ? "Активен" : "Отключён"}
                  </button>
                </div>
                <p className="mt-2 text-xs text-[#8E8E98]">
                  Скидка{" "}
                  <b className="font-mono text-[#F4F4F6]">
                    {p.discountType === "Percent"
                      ? `${p.discountValue}%`
                      : formatRub(p.discountValue)}
                  </b>{" "}
                  · использовано{" "}
                  <b className="font-mono text-[#F4F4F6] tabular-nums">
                    {p.usedCount}/{p.maxUses}
                  </b>
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Moderation */}
      {section === "reports" && (
        <div className="space-y-4">
          {!complaints || complaints.length === 0 ? (
            <p className="rounded-xl border border-white/[0.08] bg-[#121216] p-6 text-xs text-[#8E8E98]">
              Жалоб нет.
            </p>
          ) : (
            complaints.map((c) => (
              <div
                key={c.reportId}
                className="rounded-xl border border-white/[0.08] bg-[#121216] p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-sm font-medium text-[#F4F4F6]">
                    {c.movieTitle} · {c.reviewAuthor} (★ {c.reviewRating})
                  </strong>
                  <span className="rounded bg-white/[0.08] px-2 py-0.5 font-mono text-[11px] text-[#D4D4DC]">
                    {c.status}
                  </span>
                </div>
                <p className="mt-2 text-xs text-[#D4D4DC]">
                  «{c.reviewComment}»
                </p>
                <p className="mt-1 text-[11px] text-[#E5A93C]">
                  Причина: {c.reason} ({c.reporterEmail})
                </p>
                {c.status === "Open" && (
                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await adminApi.resolveComplaint(
                          c.reportId,
                          true,
                          accessToken
                        );
                        await queryClient.invalidateQueries({
                          queryKey: ["admin-complaints"],
                        });
                      }}
                      className="cursor-pointer rounded-lg bg-red-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-700"
                    >
                      Скрыть отзыв
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminApi.resolveComplaint(
                          c.reportId,
                          false,
                          accessToken
                        );
                        await queryClient.invalidateQueries({
                          queryKey: ["admin-complaints"],
                        });
                      }}
                      className="cursor-pointer rounded-lg border border-white/[0.12] bg-[#1A1A20] px-3.5 py-2 text-xs font-medium text-[#F4F4F6] hover:bg-white/[0.08]"
                    >
                      Отклонить
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Users */}
      {section === "users" && (
        <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#121216]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] bg-[#0C0C0F] font-mono text-[11px] text-[#8E8E98]">
                <th scope="col" className="p-4 font-medium">
                  Пользователь
                </th>
                <th scope="col" className="p-4 font-medium">
                  Роль
                </th>
                <th scope="col" className="p-4 font-medium">
                  Дата
                </th>
                <th scope="col" className="p-4 font-medium">
                  Статус
                </th>
              </tr>
            </thead>
            <tbody>
              {(users ?? []).map((u) => (
                <tr
                  key={u.id}
                  className="border-b border-white/[0.06] last:border-b-0"
                >
                  <td className="p-4">
                    <b className="font-medium text-[#F4F4F6]">
                      {u.displayName}
                    </b>
                    <span className="block font-mono text-[11px] text-[#8E8E98]">
                      {u.email}
                    </span>
                  </td>
                  <td className="p-4">
                    <select
                      aria-label={`Роль пользователя ${u.email}`}
                      value={u.role}
                      onChange={async (e) => {
                        await adminApi.updateUser(
                          u.id,
                          {
                            role: e.target.value as UserRole,
                            isBlocked: u.isBlocked,
                          },
                          accessToken
                        );
                        await queryClient.invalidateQueries({
                          queryKey: ["admin-users"],
                        });
                      }}
                      className="rounded border border-white/[0.1] bg-[#0C0C0F] px-2 py-1 text-xs text-[#F4F4F6]"
                    >
                      <option value="User">User</option>
                      <option value="Support">Support</option>
                      <option value="Admin">Admin</option>
                    </select>
                  </td>
                  <td className="p-4 font-mono text-[#8E8E98]">
                    {formatDateRu(u.createdAtUtc)}
                  </td>
                  <td className="p-4">
                    <button
                      type="button"
                      onClick={async () => {
                        await adminApi.updateUser(
                          u.id,
                          { role: u.role, isBlocked: !u.isBlocked },
                          accessToken
                        );
                        await queryClient.invalidateQueries({
                          queryKey: ["admin-users"],
                        });
                      }}
                      className={`cursor-pointer rounded px-2.5 py-1 text-[11px] font-medium ${
                        u.isBlocked
                          ? "bg-red-500/15 text-red-400"
                          : "bg-emerald-500/15 text-emerald-400"
                      }`}
                    >
                      {u.isBlocked ? "Заблокирован" : "Активен"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Movie Create/Edit Modal */}
      <Dialog open={movieModalOpen} onOpenChange={setMovieModalOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto border-white/[0.1] bg-[#121216] text-[#F4F4F6]">
          <DialogHeader>
            <DialogTitle className="font-display text-xl font-bold">
              {editingId ? "Редактировать фильм" : "Новый фильм"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveMovie} className="space-y-3 text-xs">
            <div className="rounded-xl border border-white/[0.08] bg-[#0C0C0F] p-3">
              <span className="mb-1.5 block font-medium text-[#E5A93C]">
                Импорт из TMDB (фильмы и сериалы)
              </span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tmdbQuery}
                  onChange={(e) => setTmdbQuery(e.target.value)}
                  placeholder="Название для поиска в TMDB..."
                  className="h-9 flex-1 rounded-lg border border-white/[0.1] bg-[#121216] px-3 text-xs text-[#F4F4F6]"
                />
                <button
                  type="button"
                  disabled={tmdbSearching}
                  onClick={() => void handleSearchTmdb()}
                  className="h-9 cursor-pointer rounded-lg bg-[#E5A93C] px-3 text-xs font-semibold text-[#08080A] hover:bg-[#EEB952] disabled:opacity-50"
                >
                  {tmdbSearching ? "Поиск..." : "Найти в TMDB"}
                </button>
              </div>
              {tmdbMatches.length > 0 && (
                <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">
                  {tmdbMatches.map((item) => (
                    <button
                      key={`${item.mediaType}-${item.tmdbId}`}
                      type="button"
                      onClick={() => void handleApplyTmdb(item)}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg p-1.5 text-left hover:bg-white/[0.06]"
                    >
                      {item.posterUrl && (
                        <img
                          src={item.posterUrl}
                          alt={item.title}
                          className="h-10 w-7 rounded object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-[#F4F4F6]">
                          {item.title}
                        </p>
                        <p className="font-mono text-[10px] text-[#8E8E98]">
                          {item.mediaType.toUpperCase()} · {item.releaseYear} · ★{" "}
                          {item.tmdbRating.toFixed(1)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="m-tmdb" className="mb-1 block font-medium text-[#D4D4DC]">
                  TMDB ID
                </label>
                <input
                  id="m-tmdb"
                  type="number"
                  value={tmdbId ?? ""}
                  onChange={(e) =>
                    setTmdbId(e.target.value ? Number(e.target.value) : null)
                  }
                  placeholder="Напр. 157336"
                  className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3 font-mono text-[#F4F4F6]"
                />
              </div>
              <div>
                <label htmlFor="m-type" className="mb-1 block font-medium text-[#D4D4DC]">
                  Тип контента
                </label>
                <select
                  id="m-type"
                  value={mediaType}
                  onChange={(e) =>
                    setMediaType(e.target.value === "tv" ? "tv" : "movie")
                  }
                  className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3 text-[#F4F4F6]"
                >
                  <option value="movie">Фильм</option>
                  <option value="tv">Сериал</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="m-title"
                className="mb-1 block font-medium text-[#D4D4DC]"
              >
                Название
              </label>
              <input
                id="m-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3 text-[#F4F4F6]"
              />
            </div>

            <div>
              <label
                htmlFor="m-poster"
                className="mb-1 block font-medium text-[#D4D4DC]"
              >
                URL постера
              </label>
              <div className="flex gap-2">
                <input
                  id="m-poster"
                  value={posterUrl}
                  onChange={(e) => setPosterUrl(e.target.value)}
                  className="h-10 flex-1 rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3 font-mono text-[11px] text-[#F4F4F6]"
                />
                <button
                  type="button"
                  disabled={lookingUpPoster}
                  onClick={() => void handleLookupPoster()}
                  className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#1A1A20] px-3 text-xs font-medium text-[#E5A93C] hover:bg-white/[0.08] disabled:opacity-50"
                >
                  <MagicWand weight="regular" className="h-3.5 w-3.5" />
                  {lookingUpPoster ? "Поиск..." : "Найти постер"}
                </button>
              </div>
              {posterHint && (
                <p className="mt-1 text-[11px] text-[#8E8E98]">{posterHint}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="m-desc"
                className="mb-1 block font-medium text-[#D4D4DC]"
              >
                Описание
              </label>
              <textarea
                id="m-desc"
                required
                minLength={5}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] p-3 text-[#F4F4F6]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="m-dir"
                  className="mb-1 block font-medium text-[#D4D4DC]"
                >
                  Режиссёр
                </label>
                <input
                  id="m-dir"
                  required
                  value={director}
                  onChange={(e) => setDirector(e.target.value)}
                  className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3 text-[#F4F4F6]"
                />
              </div>
              <div>
                <label
                  htmlFor="m-actors"
                  className="mb-1 block font-medium text-[#D4D4DC]"
                >
                  В ролях (через запятую)
                </label>
                <input
                  id="m-actors"
                  value={actorsStr}
                  onChange={(e) => setActorsStr(e.target.value)}
                  className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3 text-[#F4F4F6]"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="m-year"
                  className="mb-1 block font-medium text-[#D4D4DC]"
                >
                  Год
                </label>
                <input
                  id="m-year"
                  type="number"
                  value={releaseYear}
                  onChange={(e) => setReleaseYear(Number(e.target.value))}
                  className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3 font-mono text-[#F4F4F6]"
                />
              </div>
              <div>
                <label
                  htmlFor="m-dur"
                  className="mb-1 block font-medium text-[#D4D4DC]"
                >
                  Длит. (мин)
                </label>
                <input
                  id="m-dur"
                  type="number"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3 font-mono text-[#F4F4F6]"
                />
              </div>
              <div>
                <label
                  htmlFor="m-age"
                  className="mb-1 block font-medium text-[#D4D4DC]"
                >
                  Возраст
                </label>
                <input
                  id="m-age"
                  value={ageRating}
                  onChange={(e) => setAgeRating(e.target.value)}
                  className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3 font-mono text-[#F4F4F6]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="m-rent"
                  className="mb-1 block font-medium text-[#D4D4DC]"
                >
                  Аренда (₽)
                </label>
                <input
                  id="m-rent"
                  type="number"
                  value={rentalPrice}
                  onChange={(e) => setRentalPrice(Number(e.target.value))}
                  className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3 font-mono text-[#F4F4F6]"
                />
              </div>
              <div>
                <label
                  htmlFor="m-buy"
                  className="mb-1 block font-medium text-[#D4D4DC]"
                >
                  Покупка (₽)
                </label>
                <input
                  id="m-buy"
                  type="number"
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(Number(e.target.value))}
                  className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3 font-mono text-[#F4F4F6]"
                />
              </div>
            </div>
            <div>
              <span className="mb-1 block font-medium text-[#D4D4DC]">
                Жанры
              </span>
              <div className="flex flex-wrap gap-2">
                {(genres ?? []).map((g) => {
                  const checked = selectedGenres.includes(g.id);
                  return (
                    <label
                      key={g.id}
                      className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-medium ${
                        checked
                          ? "border-[#E5A93C] bg-[#E5A93C] text-[#08080A]"
                          : "border-white/[0.1] bg-[#0C0C0F] text-[#D4D4DC]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedGenres((prev) =>
                            checked
                              ? prev.filter((id) => id !== g.id)
                              : [...prev, g.id]
                          )
                        }
                        className="sr-only"
                      />
                      {g.name}
                    </label>
                  );
                })}
              </div>
            </div>
            <button
              type="submit"
              className="mt-2 h-11 w-full cursor-pointer rounded-lg bg-[#E5A93C] font-semibold text-[#08080A] hover:bg-[#EEB952]"
            >
              Сохранить
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
