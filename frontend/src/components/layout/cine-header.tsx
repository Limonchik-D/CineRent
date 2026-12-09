"use client";

import {
  Bell,
  FilmSlate,
  ShieldCheck,
  SignIn,
  SignOut,
  UserCircle,
} from "@phosphor-icons/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AnimatedList } from "@/components/ui/animated-list";
import { accountApi, ordersApi } from "@/lib/api/endpoints";
import { formatDateRu } from "@/lib/utils/format";
import { useAuthStore } from "@/stores/auth-store";
import { ExpandableHeaderSearch } from "./expandable-header-search";

export function CineHeader() {
  return (
    <Suspense
      fallback={
        <header className="sticky top-0 z-40 h-16 border-b border-white/[0.08] bg-[#08080A]/90 backdrop-blur-xl" />
      }
    >
      <CineHeaderInner />
    </Suspense>
  );
}

function CineHeaderInner() {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { user, accessToken, logout } = useAuthStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [nowMs, setNowMs] = useState(0);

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

  const { data: notifications } = useQuery({
    queryKey: ["my-notifications", accessToken],
    queryFn: () => accountApi.getNotifications(accessToken!),
    enabled: Boolean(accessToken),
  });

  const activeRentalsCount =
    nowMs === 0
      ? 0
      : (orders?.filter(
          (o) =>
            o.status === "Paid" &&
            o.accessType === "Rent" &&
            o.rentalExpiresAtUtc &&
            new Date(o.rentalExpiresAtUtc).getTime() > nowMs
        ).length ?? 0);

  const unreadCount = notifications?.filter((n) => !n.isRead).length ?? 0;

  const handleMarkRead = async (id: string) => {
    if (!accessToken) return;
    await accountApi.markNotificationRead(id, accessToken);
    await queryClient.invalidateQueries({ queryKey: ["my-notifications"] });
  };

  const navItems = [
    { href: "/catalog", label: "Каталог", match: pathname === "/catalog" },
    { href: "/premieres", label: "Премьеры", match: pathname === "/premieres" },
    { href: "/account?tab=collections", label: "Подборки", match: false },
    { href: "/catalog?sortBy=rating", label: "Высокий рейтинг", match: false },
  ];

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-white/[0.08] bg-[#08080A]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-full w-[min(100%-32px,1360px)] items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="font-display inline-flex items-center gap-2.5 text-lg font-semibold tracking-tight text-[#F5F5F7]"
          >
            <span className="grid h-8 w-8 place-items-center rounded-md bg-[#E5A93C] text-[#08080A]">
              <FilmSlate size={18} weight="fill" aria-hidden="true" />
            </span>
            <span>CineRent</span>
          </Link>

          <nav
            aria-label="Основная навигация"
            className="hidden items-center gap-6 md:flex"
          >
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`relative py-5 text-xs font-medium transition-colors ${
                  item.match
                    ? "text-[#F5F5F7] after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-[#E5A93C]"
                    : "text-[#8E8E98] hover:text-[#F5F5F7]"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <ExpandableHeaderSearch />

          {user ? (
            <>
              <Link
                href="/account"
                className="hidden items-center gap-2 rounded-lg border border-white/[0.08] bg-[#121216] px-3 py-1.5 text-xs font-medium text-[#F5F5F7] hover:border-[#E5A93C]/40 sm:inline-flex"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#E5A93C]" />
                <span className="font-mono text-[11px] tabular-nums">
                  {activeRentalsCount > 0
                    ? `Аренда: ${activeRentalsCount}`
                    : "Мои фильмы"}
                </span>
              </Link>

              <div className="relative">
                <button
                  type="button"
                  aria-label="Уведомления"
                  aria-expanded={notifOpen}
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#121216] text-[#F5F5F7] hover:bg-[#1A1A20] cursor-pointer"
                >
                  <Bell
                    size={16}
                    weight={unreadCount > 0 ? "fill" : "regular"}
                    className={unreadCount > 0 ? "text-[#E5A93C]" : undefined}
                    aria-hidden="true"
                  />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 grid h-4 min-w-4 place-items-center rounded-full bg-[#E5A93C] px-1 font-mono text-[10px] font-semibold text-[#08080A] tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 z-50 mt-2 w-80 rounded-xl border border-white/10 bg-[#121216] p-3 shadow-2xl">
                    <div className="mb-2 flex items-center justify-between border-b border-white/[0.08] pb-2">
                      <span className="text-xs font-semibold text-[#F5F5F7]">
                        Уведомления
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs text-[#8E8E98] hover:text-[#F5F5F7] cursor-pointer"
                      >
                        Закрыть
                      </button>
                    </div>
                    {notifications && notifications.length > 0 ? (
                      <AnimatedList className="max-h-72 gap-2 overflow-y-auto">
                        {notifications.slice(0, 5).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => void handleMarkRead(n.id)}
                            className={`w-full rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                              n.isRead
                                ? "border-white/[0.06] bg-[#08080A]/60 text-[#8E8E98]"
                                : "border-[#E5A93C]/30 bg-[#E5A93C]/10 text-[#F5F5F7]"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold">
                                {n.title}
                              </span>
                              {!n.isRead && (
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#E5A93C]" />
                              )}
                            </div>
                            <p className="mt-1 text-[11px] leading-relaxed text-[#8E8E98]">
                              {n.message}
                            </p>
                            <span className="mt-1 block font-mono text-[10px] text-[#8E8E98]">
                              {formatDateRu(n.createdAtUtc)}
                            </span>
                          </button>
                        ))}
                      </AnimatedList>
                    ) : (
                      <p className="py-6 text-center text-xs text-[#8E8E98]">
                        Новых уведомлений нет
                      </p>
                    )}
                  </div>
                )}
              </div>

              {(user.role === "Admin" || user.role === "Support") && (
                <Link
                  href="/admin"
                  className="hidden items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#121216] px-3 py-2 text-xs font-medium text-[#F5F5F7] hover:border-[#E5A93C]/50 sm:inline-flex"
                >
                  <ShieldCheck
                    size={15}
                    weight="fill"
                    className="text-[#E5A93C]"
                    aria-hidden="true"
                  />
                  Админка
                </Link>
              )}

              <Link
                href="/account"
                title={user.displayName}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#1A1A20] border border-white/10 px-3 text-xs font-semibold text-[#F5F5F7] hover:border-[#E5A93C]/40"
              >
                <UserCircle
                  size={16}
                  weight="fill"
                  className="text-[#E5A93C]"
                  aria-hidden="true"
                />
                <span className="hidden max-w-[90px] truncate sm:inline">
                  {user.displayName.split(" ")[0]}
                </span>
              </Link>

              <button
                type="button"
                aria-label="Выйти"
                onClick={() => {
                  logout();
                  queryClient.clear();
                  router.push("/");
                }}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] text-[#8E8E98] hover:bg-[#1A1A20] hover:text-[#F5F5F7] cursor-pointer"
              >
                <SignOut size={16} weight="regular" aria-hidden="true" />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/auth/login"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-[#121216] px-3.5 text-xs font-medium text-[#F5F5F7] hover:bg-[#1A1A20]"
              >
                <SignIn size={15} weight="regular" aria-hidden="true" />
                Войти
              </Link>
              <Link
                href="/auth/register"
                className="hidden h-9 items-center rounded-lg bg-[#E5A93C] px-3.5 text-xs font-semibold text-[#08080A] hover:bg-[#ebb754] sm:inline-flex"
              >
                Регистрация
              </Link>
            </div>
          )}

          <button
            type="button"
            aria-label={mobileMenuOpen ? "Закрыть меню" : "Открыть меню"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className={`relative grid h-9 w-9 cursor-pointer place-items-center rounded-full border transition-colors md:hidden ${
              mobileMenuOpen
                ? "border-[#E5A93C] bg-[#E5A93C]/15 text-[#E5A93C]"
                : "border-white/10 bg-[#121216] text-[#F5F5F7] hover:border-white/25"
            }`}
          >
            <div className="flex h-3.5 w-4 flex-col justify-between">
              <motion.span
                animate={
                  mobileMenuOpen
                    ? { rotate: 45, y: 6 }
                    : { rotate: 0, y: 0 }
                }
                transition={{ type: "spring", stiffness: 420, damping: 26 }}
                className="block h-0.5 w-full origin-center rounded-full bg-current"
              />
              <motion.span
                animate={
                  mobileMenuOpen
                    ? { opacity: 0, scaleX: 0 }
                    : { opacity: 1, scaleX: 1 }
                }
                transition={{ duration: 0.15 }}
                className="block h-0.5 w-full rounded-full bg-current"
              />
              <motion.span
                animate={
                  mobileMenuOpen
                    ? { rotate: -45, y: -6 }
                    : { rotate: 0, y: 0 }
                }
                transition={{ type: "spring", stiffness: 420, damping: 26 }}
                className="block h-0.5 w-full origin-center rounded-full bg-current"
              />
            </div>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            className="overflow-hidden border-b border-white/[0.08] bg-[#121216]/98 backdrop-blur-xl md:hidden"
          >
            <nav
              aria-label="Мобильная навигация"
              className="flex flex-col gap-1 px-4 py-4"
            >
              {navItems.map((item, idx) => (
                <motion.div
                  key={item.href}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.04, duration: 0.18 }}
                >
                  <Link
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      item.match
                        ? "bg-[#E5A93C]/12 text-[#E5A93C]"
                        : "text-[#F5F5F7] hover:bg-white/[0.05]"
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.match && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#E5A93C]" />
                    )}
                  </Link>
                </motion.div>
              ))}
              {!user && (
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.18, duration: 0.18 }}
                  className="mt-2 border-t border-white/[0.06] pt-3"
                >
                  <Link
                    href="/auth/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block rounded-xl bg-[#E5A93C] px-4 py-2.5 text-center text-xs font-semibold text-[#08080A]"
                  >
                    Создать аккаунт
                  </Link>
                </motion.div>
              )}
              {(user?.role === "Admin" || user?.role === "Support") && (
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.2, duration: 0.18 }}
                >
                  <Link
                    href="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#E5A93C] hover:bg-white/[0.05]"
                  >
                    Панель управления
                  </Link>
                </motion.div>
              )}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
