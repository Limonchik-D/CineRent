"use client";

import {
  BookmarkSimple,
  CaretRight,
  Clock,
  FilmStrip,
  FolderPlus,
  GearSix,
  Play,
  Printer,
  Receipt,
  ShieldCheck,
} from "@phosphor-icons/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { MovieCard } from "@/components/movies/movie-card";
import { AnimatedList } from "@/components/ui/animated-list";
import { AnimatedTabsBar } from "@/components/ui/animated-tabs-bar";
import { ConfirmDeleteButton } from "@/components/ui/confirm-delete-button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { HaloCard } from "@/components/ui/halo-card";
import { AiBlobWarpAvatar } from "@/components/ui/halo-search";
import { MagicCard } from "@/components/ui/magic-card";
import { NumberTicker } from "@/components/ui/number-ticker";
import { ApiError } from "@/lib/api/client";
import { accountApi, authApi, ordersApi } from "@/lib/api/endpoints";
import type { ReceiptDto } from "@/lib/types/api";
import {
  formatDateRu,
  formatRemainingTime,
  formatRub,
} from "@/lib/utils/format";
import { useAuthStore } from "@/stores/auth-store";

export function AccountView() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user, accessToken, hasHydrated, setUser } = useAuthStore();

  const initialTab = searchParams.get("tab") ?? "films";
  const [tabOverride, setTabOverride] = useState<string | null>(null);
  const tab = tabOverride ?? initialTab;
  const setTab = (next: string) => setTabOverride(next);
  const [newCollectionTitle, setNewCollectionTitle] = useState("");
  const [newCollectionDesc, setNewCollectionDesc] = useState("");
  const [profileNameOverride, setProfileNameOverride] = useState<string | null>(
    null
  );
  const [notifyNewOverride, setNotifyNewOverride] = useState<boolean | null>(
    null
  );
  const [notifyPromosOverride, setNotifyPromosOverride] = useState<
    boolean | null
  >(null);
  const profileName = profileNameOverride ?? user?.displayName ?? "";
  const notifyNew = notifyNewOverride ?? user?.notifyNewReleases ?? true;
  const notifyPromos = notifyPromosOverride ?? user?.notifyPromos ?? true;
  const [nowMs, setNowMs] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptDto | null>(null);

  useEffect(() => {
    const init = setTimeout(() => setNowMs(Date.now()), 0);
    const id = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => {
      clearTimeout(init);
      clearInterval(id);
    };
  }, []);

  const { data: orders } = useQuery({
    queryKey: ["my-orders", accessToken],
    queryFn: () => ordersApi.getMyOrders(accessToken!),
    enabled: Boolean(accessToken),
  });

  const { data: history } = useQuery({
    queryKey: ["my-history", accessToken],
    queryFn: () => accountApi.getHistory(accessToken!),
    enabled: Boolean(accessToken),
  });

  const { data: collections } = useQuery({
    queryKey: ["my-collections", accessToken],
    queryFn: () => accountApi.getCollections(accessToken!),
    enabled: Boolean(accessToken),
  });

  const { data: notifications } = useQuery({
    queryKey: ["my-notifications", accessToken],
    queryFn: () => accountApi.getNotifications(accessToken!),
    enabled: Boolean(accessToken),
  });

  if (!hasHydrated) {
    return (
      <div className="mx-auto w-[min(100%-32px,1240px)] py-16 text-xs text-[#8E8E98]">
        Загрузка...
      </div>
    );
  }

  if (!user || !accessToken) {
    return (
      <div className="mx-auto w-[min(100%-32px,1240px)] py-20 text-center">
        <h1 className="font-display text-3xl font-bold text-[#F4F4F6]">
          Войдите в профиль
        </h1>
        <p className="mt-2 text-xs text-[#8E8E98]">
          Здесь хранятся аренды, купленные фильмы, подборки и чеки.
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

  const paidOrders = orders?.filter((o) => o.status === "Paid") ?? [];
  const totalSpent = paidOrders.reduce((acc, o) => acc + o.totalAmount, 0);
  const activeRentals = paidOrders.filter(
    (o) =>
      o.accessType === "Rent" &&
      o.rentalExpiresAtUtc &&
      (nowMs === 0 || new Date(o.rentalExpiresAtUtc).getTime() > nowMs)
  );
  const purchased = paidOrders.filter((o) => o.accessType === "Purchase");

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCollectionTitle.trim()) return;
    setNotice(null);
    try {
      await accountApi.createCollection(
        {
          title: newCollectionTitle.trim(),
          description: newCollectionDesc.trim() || undefined,
        },
        accessToken
      );
      setNewCollectionTitle("");
      setNewCollectionDesc("");
      await queryClient.invalidateQueries({ queryKey: ["my-collections"] });
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : "Ошибка создания.");
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      const updated = await authApi.updateMe(accessToken, {
        displayName: profileName,
        notifyNewReleases: notifyNew,
        notifyPromos: notifyPromos,
      });
      setUser(updated);
      setNotice("Изменения сохранены.");
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : "Ошибка сохранения.");
    }
  };

  const handleToggle2Fa = async () => {
    const res = await authApi.toggleTwoFactor(accessToken);
    setUser({ ...user, twoFactorEnabled: res.twoFactorEnabled });
    setNotice(
      res.twoFactorEnabled ? "2FA включена." : "2FA отключена."
    );
  };

  const handleOpenReceipt = async (orderId: string) => {
    const receipt = await ordersApi.getReceipt(orderId, accessToken);
    setActiveReceipt(receipt);
  };

  return (
    <div className="mx-auto w-[min(100%-32px,1240px)] pb-24">
      <nav aria-label="Навигация" className="py-6 text-xs text-[#8E8E98]">
        <Link href="/" className="hover:text-[#F4F4F6]">
          Главная
        </Link>{" "}
        <span className="mx-1.5 text-white/20">/</span>
        <span className="text-[#F4F4F6]">Кабинет</span>
      </nav>

      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#F4F4F6] sm:text-5xl">
            Моё кино
          </h1>
          <p className="mt-1.5 text-xs text-[#8E8E98]">
            Активные аренды, коллекция, подборки и история платежей
          </p>
        </div>

        <HaloCard
          padding="sm"
          aria-label="Карточка профиля"
          className="w-full sm:w-auto sm:min-w-[290px]"
        >
          <div className="flex items-center gap-3.5">
            <div className="relative shrink-0">
              <AiBlobWarpAvatar
                className="size-11"
                warpProps={{
                  colors: [
                    "#E5A93C",
                    "#9E6F1F",
                    "#F5D08A",
                    "#2A1F0D",
                    "#D4952A",
                  ],
                }}
              />
              <span className="pointer-events-none absolute inset-0 grid place-items-center font-display text-xs font-bold text-[#08080A]">
                {user.displayName.slice(0, 1).toUpperCase()}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <b className="truncate text-xs font-semibold text-[#F4F4F6]">
                  {user.displayName}
                </b>
                <span className="rounded-full border border-[#E5A93C]/35 bg-[#E5A93C]/12 px-2 py-0.5 font-mono text-[10px] font-medium text-[#E5A93C]">
                  {user.role === "Admin" ? "Admin" : "Pro"}
                </span>
              </div>
              <small className="block truncate font-mono text-[11px] text-[#8E8E98]">
                {user.email}
              </small>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-4 border-t border-white/[0.06] pt-2.5 font-mono text-[10px] text-[#8E8E98]">
            <span>Фильмов: {activeRentals.length + purchased.length}</span>
            <span className={user.twoFactorEnabled ? "text-emerald-400" : ""}>
              2FA: {user.twoFactorEnabled ? "Вкл" : "Выкл"}
            </span>
          </div>
        </HaloCard>
      </div>

      <AnimatedTabsBar
        className="mb-8"
        activeId={tab}
        onChange={setTab}
        tabs={[
          {
            id: "films",
            label: "Фильмы и аренды",
            icon: FilmStrip,
            badge: activeRentals.length + purchased.length,
          },
          {
            id: "collections",
            label: "Подборки и избранное",
            icon: BookmarkSimple,
          },
          {
            id: "payments",
            label: "Платежи",
            icon: Receipt,
          },
          {
            id: "profile",
            label: "Настройки",
            icon: GearSix,
            badge: notifications?.filter((n) => !n.isRead).length ?? 0,
          },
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

      {/* TAB 1: Films */}
      {tab === "films" && (
        <div className="space-y-12">
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-[#F4F4F6]">
                Активные аренды
              </h2>
              <Link
                href="/catalog"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#E5A93C] hover:underline"
              >
                В каталог
                <CaretRight weight="regular" className="h-3.5 w-3.5" />
              </Link>
            </div>

            {activeRentals.length === 0 ? (
              <p className="rounded-xl border border-white/[0.08] bg-[#121216] p-6 text-xs text-[#8E8E98]">
                Активных аренд пока нет.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {activeRentals.map((o) => (
                  <div
                    key={o.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#121216] p-5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded border border-[#E5A93C]/30 bg-[#E5A93C]/10 px-2 py-0.5 font-mono text-[11px] text-[#E5A93C]">
                        <Clock weight="fill" className="h-3 w-3" aria-hidden="true" />
                        Осталось {formatRemainingTime(o.rentalExpiresAtUtc)}
                      </span>
                      <h3 className="font-display mt-2 text-lg font-bold text-[#F4F4F6]">
                        {o.movieTitle}
                      </h3>
                      <p className="mt-1 font-mono text-[11px] text-[#8E8E98]">
                        {formatDateRu(o.createdAtUtc)}
                      </p>
                    </div>

                    <Link
                      href={`/watch/${o.movieSlug}`}
                      className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2.5 text-xs font-semibold text-[#08080A] hover:bg-[#EEB952]"
                    >
                      <Play weight="fill" className="h-3.5 w-3.5" />
                      Смотреть
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="font-display mb-4 text-xl font-bold text-[#F4F4F6]">
              Купленные фильмы
            </h2>
            {purchased.length === 0 ? (
              <p className="rounded-xl border border-white/[0.08] bg-[#121216] p-6 text-xs text-[#8E8E98]">
                Купленных фильмов пока нет.
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {purchased.map((o) => (
                  <div
                    key={o.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#121216] p-4"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-[10px] text-emerald-400">
                        Куплено
                      </span>
                      <h3 className="mt-1 truncate text-sm font-medium text-[#F4F4F6]">
                        {o.movieTitle}
                      </h3>
                    </div>
                    <Link
                      href={`/watch/${o.movieSlug}`}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#E5A93C] px-3 py-2 text-xs font-semibold text-[#08080A] hover:bg-[#EEB952]"
                    >
                      <Play weight="fill" className="h-3.5 w-3.5" />
                      Смотреть
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="font-display mb-4 text-xl font-bold text-[#F4F4F6]">
              Продолжить просмотр
            </h2>
            {!history || history.length === 0 ? (
              <p className="rounded-xl border border-white/[0.08] bg-[#121216] p-6 text-xs text-[#8E8E98]">
                Вы ещё не запускали фильмы.
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {history.map((h) => {
                  const pct = Math.min(
                    100,
                    Math.round((h.positionSeconds / (h.durationMinutes * 60)) * 100)
                  );
                  return (
                    <Link
                      key={h.movieId}
                      href={`/watch/${h.slug}`}
                      className="flex items-center gap-4 rounded-xl border border-white/[0.08] bg-[#121216] p-3.5 transition-colors hover:border-white/25"
                    >
                      <img
                        src={h.posterUrl || "/posters/default.svg"}
                        alt={h.title}
                        className="h-16 w-11 rounded object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <b className="block truncate text-xs font-medium text-[#F4F4F6]">
                          {h.title}
                        </b>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                          <div
                            className="h-full bg-[#E5A93C]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="mt-1.5 block font-mono text-[10px] text-[#8E8E98] tabular-nums">
                          {h.isCompleted ? "Просмотрено" : `${pct}%`}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: Collections */}
      {tab === "collections" && (
        <div className="space-y-8">
          <form
            onSubmit={handleCreateCollection}
            className="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-[#121216] p-5 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <label
                htmlFor="col-title"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#D4D4DC]"
              >
                <FolderPlus weight="regular" className="h-4 w-4 text-[#E5A93C]" />
                Новая подборка
              </label>
              <input
                id="col-title"
                type="text"
                required
                value={newCollectionTitle}
                onChange={(e) => setNewCollectionTitle(e.target.value)}
                placeholder="Название, например: На выходные"
                className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3 text-xs text-[#F4F4F6] placeholder:text-[#666670] focus:border-[#E5A93C] focus:outline-none"
              />
            </div>
            <div className="flex-1">
              <label
                htmlFor="col-desc"
                className="mb-1.5 block text-xs text-[#8E8E98]"
              >
                Описание
              </label>
              <input
                id="col-desc"
                type="text"
                value={newCollectionDesc}
                onChange={(e) => setNewCollectionDesc(e.target.value)}
                placeholder="Необязательно"
                className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3 text-xs text-[#F4F4F6] placeholder:text-[#666670] focus:border-[#E5A93C] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="h-10 cursor-pointer rounded-lg bg-[#E5A93C] px-5 text-xs font-semibold text-[#08080A] hover:bg-[#EEB952]"
            >
              Создать
            </button>
          </form>

          {(collections ?? []).map((col) => (
            <section
              key={col.id}
              className="rounded-xl border border-white/[0.08] bg-[#121216] p-6"
            >
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-medium text-[#E5A93C]">
                    {col.type === "Watchlist" ? "Избранное" : "Подборка"}
                  </span>
                  <h2 className="font-display text-xl font-bold text-[#F4F4F6]">
                    {col.title}
                  </h2>
                  {col.description && (
                    <p className="mt-0.5 text-xs text-[#8E8E98]">
                      {col.description}
                    </p>
                  )}
                </div>

                {col.type === "Custom" && (
                  <ConfirmDeleteButton
                    label="Удалить"
                    confirmLabel="Отмена"
                    onConfirm={async () => {
                      await accountApi.deleteCollection(col.id, accessToken);
                      await queryClient.invalidateQueries({
                        queryKey: ["my-collections"],
                      });
                    }}
                  />
                )}
              </div>

              {col.movies.length === 0 ? (
                <p className="text-xs text-[#8E8E98]">
                  Здесь пока нет фильмов.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                  {col.movies.map((m) => (
                    <div key={m.id} className="space-y-2">
                      <MovieCard movie={m} />
                      <button
                        type="button"
                        onClick={async () => {
                          await accountApi.removeMovieFromCollection(
                            col.id,
                            m.id,
                            accessToken
                          );
                          await queryClient.invalidateQueries({
                            queryKey: ["my-collections"],
                          });
                        }}
                        className="cursor-pointer text-[11px] text-[#8E8E98] hover:text-red-400"
                      >
                        Убрать
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {/* TAB 3: Payments & Receipts */}
      {tab === "payments" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <MagicCard
              className="rounded-2xl border border-white/[0.08] bg-[#121216] p-4"
              gradientSize={160}
              gradientColor="rgba(229, 169, 60, 0.14)"
              gradientFrom="#E5A93C"
              gradientTo="#9E6F1F"
            >
              <small className="text-[11px] text-[#8E8E98]">Всего оплачено</small>
              <strong className="font-mono mt-1.5 block text-2xl font-semibold text-[#E5A93C] tabular-nums">
                <NumberTicker value={Math.round(totalSpent)} /> ₽
              </strong>
            </MagicCard>
            <MagicCard
              className="rounded-2xl border border-white/[0.08] bg-[#121216] p-4"
              gradientSize={160}
              gradientColor="rgba(229, 169, 60, 0.12)"
              gradientFrom="#E5A93C"
              gradientTo="#9E6F1F"
            >
              <small className="text-[11px] text-[#8E8E98]">Оплаченных чеков</small>
              <strong className="font-mono mt-1.5 block text-2xl font-semibold text-[#F4F4F6] tabular-nums">
                <NumberTicker value={paidOrders.length} />
              </strong>
            </MagicCard>
            <MagicCard
              className="rounded-2xl border border-white/[0.08] bg-[#121216] p-4"
              gradientSize={160}
              gradientColor="rgba(229, 169, 60, 0.12)"
              gradientFrom="#E5A93C"
              gradientTo="#9E6F1F"
            >
              <small className="text-[11px] text-[#8E8E98]">Активных аренд</small>
              <strong className="font-mono mt-1.5 block text-2xl font-semibold text-[#F4F4F6] tabular-nums">
                <NumberTicker value={activeRentals.length} />
              </strong>
            </MagicCard>
          </div>

          <HaloCard padding="none" aria-label="История платежей">
            <div className="overflow-x-auto rounded-[inherit]">
              <table className="w-full border-collapse text-left text-xs">
                <caption className="sr-only">История заказов и квитанций</caption>
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#0C0C0F]/80 font-mono text-[11px] text-[#8E8E98]">
                    <th scope="col" className="p-4 font-medium">
                      Фильм
                    </th>
                    <th scope="col" className="p-4 font-medium">
                      Дата
                    </th>
                    <th scope="col" className="p-4 font-medium">
                      Тип
                    </th>
                    <th scope="col" className="p-4 font-medium">
                      Статус
                    </th>
                    <th scope="col" className="p-4 font-medium">
                      Сумма
                    </th>
                    <th scope="col" className="p-4 font-medium">
                      Чек
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(orders ?? []).map((o) => (
                    <tr
                      key={o.id}
                      className="border-b border-white/[0.06] transition-colors last:border-b-0 hover:bg-white/[0.03]"
                    >
                      <td className="p-4 font-medium text-[#F4F4F6]">
                        {o.movieTitle}
                      </td>
                      <td className="p-4 font-mono text-[#8E8E98]">
                        {formatDateRu(o.createdAtUtc)}
                      </td>
                      <td className="p-4 text-[#D4D4DC]">
                        {o.accessType === "Rent" ? "Аренда 48 ч" : "Покупка"}
                      </td>
                      <td className="p-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            o.status === "Paid"
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-red-500/15 text-red-400"
                          }`}
                        >
                          {o.status === "Paid" ? "Оплачен" : "Отклонён"}
                        </span>
                      </td>
                      <td className="p-4 font-mono font-semibold text-[#F4F4F6] tabular-nums">
                        {formatRub(o.totalAmount)}
                      </td>
                      <td className="p-4">
                        {o.status === "Paid" && o.receiptNumber ? (
                          <button
                            type="button"
                            onClick={() => void handleOpenReceipt(o.id)}
                            className="cursor-pointer rounded-full border border-[#E5A93C]/30 bg-[#E5A93C]/10 px-2.5 py-1 font-mono text-[11px] text-[#E5A93C] transition-colors hover:bg-[#E5A93C] hover:text-[#08080A]"
                          >
                            {o.receiptNumber}
                          </button>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </HaloCard>
        </div>
      )}

      {/* TAB 4: Profile, 2FA, Notifications */}
      {tab === "profile" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-6">
            <form
              onSubmit={handleProfileSave}
              className="space-y-4 rounded-xl border border-white/[0.08] bg-[#121216] p-6"
            >
              <h2 className="font-display text-xl font-bold text-[#F4F4F6]">
                Профиль и уведомления
              </h2>

              <div>
                <label
                  htmlFor="profile-name"
                  className="mb-1.5 block text-xs font-medium text-[#D4D4DC]"
                >
                  Имя
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileNameOverride(e.target.value)}
                  className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3 text-xs text-[#F4F4F6] focus:border-[#E5A93C] focus:outline-none"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#D4D4DC]">
                <input
                  type="checkbox"
                  checked={notifyNew}
                  onChange={(e) => setNotifyNewOverride(e.target.checked)}
                  className="accent-[#E5A93C]"
                />
                Новинки каталога
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#D4D4DC]">
                <input
                  type="checkbox"
                  checked={notifyPromos}
                  onChange={(e) => setNotifyPromosOverride(e.target.checked)}
                  className="accent-[#E5A93C]"
                />
                Скидки и промокоды
              </label>

              <button
                type="submit"
                className="cursor-pointer rounded-lg bg-[#E5A93C] px-5 py-2.5 text-xs font-semibold text-[#08080A] hover:bg-[#EEB952]"
              >
                Сохранить
              </button>
            </form>

            <div className="rounded-xl border border-white/[0.08] bg-[#121216] p-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F4F4F6]">
                    <ShieldCheck
                      weight={user.twoFactorEnabled ? "fill" : "regular"}
                      className="h-4 w-4 text-[#E5A93C]"
                      aria-hidden="true"
                    />
                    Двухфакторная защита (2FA)
                  </h3>
                  <p className="mt-1 text-xs text-[#8E8E98]">
                    {user.twoFactorEnabled
                      ? "Включена: при входе требуется 6-значный код."
                      : "Отключена."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggle2Fa()}
                  className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold ${
                    user.twoFactorEnabled
                      ? "border border-white/[0.12] bg-[#1A1A20] text-[#F4F4F6] hover:bg-white/[0.08]"
                      : "bg-[#E5A93C] text-[#08080A] hover:bg-[#EEB952]"
                  }`}
                >
                  {user.twoFactorEnabled ? "Отключить" : "Включить"}
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#121216] p-6">
            <h2 className="font-display mb-4 text-xl font-bold text-[#F4F4F6]">
              Уведомления
            </h2>
            {notifications && notifications.length > 0 ? (
              <AnimatedList className="gap-3">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-lg border p-3.5 ${
                      n.isRead
                        ? "border-white/[0.06] bg-[#0C0C0F]"
                        : "border-[#E5A93C]/30 bg-[#E5A93C]/[0.06]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <b className="text-xs font-medium text-[#F4F4F6]">
                        {n.title}
                      </b>
                      <span className="font-mono text-[10px] text-[#8E8E98]">
                        {formatDateRu(n.createdAtUtc)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#8E8E98]">{n.message}</p>
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={async () => {
                          await accountApi.markNotificationRead(
                            n.id,
                            accessToken
                          );
                          await queryClient.invalidateQueries({
                            queryKey: ["my-notifications"],
                          });
                        }}
                        className="mt-2 cursor-pointer text-[11px] font-medium text-[#E5A93C] hover:underline"
                      >
                        Прочитано
                      </button>
                    )}
                  </div>
                ))}
              </AnimatedList>
            ) : (
              <p className="text-xs text-[#8E8E98]">Новых уведомлений нет.</p>
            )}
          </div>
        </div>
      )}

      {/* Receipt Modal */}
      <Dialog
        open={Boolean(activeReceipt)}
        onOpenChange={(open) => {
          if (!open) setActiveReceipt(null);
        }}
      >
        <DialogContent className="max-w-md border-white/[0.1] bg-[#121216] text-[#F4F4F6]">
          <DialogHeader>
            <DialogTitle className="font-display text-lg font-bold">
              Квитанция {activeReceipt?.receiptNumber}
            </DialogTitle>
          </DialogHeader>
          {activeReceipt && (
            <div className="space-y-3 text-xs">
              <div className="space-y-2 border-y border-white/[0.08] py-3">
                <p className="flex justify-between">
                  <span className="text-[#8E8E98]">Покупатель</span>
                  <b>{activeReceipt.customerName}</b>
                </p>
                <p className="flex justify-between">
                  <span className="text-[#8E8E98]">Фильм</span>
                  <b>{activeReceipt.movieTitle}</b>
                </p>
                <p className="flex justify-between">
                  <span className="text-[#8E8E98]">Услуга</span>
                  <b>
                    {activeReceipt.accessType === "Rent"
                      ? "Аренда 48 ч"
                      : "Куплено (полный доступ)"}
                  </b>
                </p>
                <p className="flex justify-between">
                  <span className="text-[#8E8E98]">Транзакция</span>
                  <span className="font-mono text-[#D4D4DC]">
                    {activeReceipt.externalTxId}
                  </span>
                </p>
                <p className="flex justify-between">
                  <span className="text-[#8E8E98]">Скидка</span>
                  <span className="font-mono tabular-nums">
                    −{formatRub(activeReceipt.discountAmount)}
                  </span>
                </p>
                <p className="flex justify-between pt-2 text-sm font-semibold">
                  <span>Итого</span>
                  <span className="font-mono text-[#E5A93C] tabular-nums">
                    {formatRub(activeReceipt.totalAmount)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#E5A93C] py-2.5 text-xs font-semibold text-[#08080A] hover:bg-[#EEB952]"
              >
                <Printer weight="regular" className="h-4 w-4" aria-hidden="true" />
                Печать / PDF
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
