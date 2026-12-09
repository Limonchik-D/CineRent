"use client";

import {
  ArrowRight,
  MagnifyingGlass,
  Star,
  X,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import useClickOutside from "@/hooks/useClickOutside";
import { moviesApi } from "@/lib/api/endpoints";
import { formatDuration, formatRub } from "@/lib/utils/format";

export function ExpandableHeaderSearch() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useClickOutside(containerRef, () => {
    setIsOpen(false);
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (isOpen) {
      const id = setTimeout(() => inputRef.current?.focus(), 60);
      return () => clearTimeout(id);
    }
  }, [isOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const { data: liveResults, isFetching } = useQuery({
    queryKey: ["header-live-search", debouncedQuery],
    queryFn: () =>
      moviesApi.getMovies({
        search: debouncedQuery || undefined,
        pageSize: 5,
        sortBy: "popular",
      }),
    enabled: isOpen,
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = query.trim();
    setIsOpen(false);
    router.push(trimmed ? `/catalog?q=${encodeURIComponent(trimmed)}` : "/catalog");
  };

  return (
    <MotionConfig transition={{ type: "spring", bounce: 0.14, duration: 0.28 }}>
      <div ref={containerRef} className="relative flex items-center">
        {/* Static-width trigger inside header so mobile/desktop header never shifts */}
        <motion.button
          type="button"
          aria-label={isOpen ? "Закрыть поиск" : "Открыть поиск"}
          aria-expanded={isOpen}
          whileTap={{ scale: 0.94 }}
          onClick={() => setIsOpen((v) => !v)}
          className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border px-3 text-xs transition-colors ${
            isOpen
              ? "border-[#E5A93C] bg-[#E5A93C]/15 text-[#E5A93C]"
              : "border-white/[0.1] bg-[#121216] text-[#D4D4DC] hover:border-white/25 hover:text-[#F5F5F7]"
          }`}
        >
          <MagnifyingGlass size={15} weight="regular" aria-hidden="true" />
          <span className="hidden lg:inline text-[#8E8E98]">Поиск...</span>
        </motion.button>

        <AnimatePresence>
          {isOpen && (
            <>
              {/* Subtle centered spotlight overlay backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                aria-hidden="true"
                onClick={() => setIsOpen(false)}
                className="fixed inset-0 top-16 z-40 bg-black/55 backdrop-blur-sm"
              />

              {/* Centered aesthetic expandable search bar + live results */}
              <motion.div
                initial={{ opacity: 0, y: -14, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.97 }}
                transition={{ type: "spring", stiffness: 380, damping: 28 }}
                className="fixed inset-x-0 top-3 z-50 mx-auto w-[min(560px,calc(100vw-24px))] overflow-hidden rounded-2xl border border-[#E5A93C]/35 bg-[#121216]/98 shadow-2xl shadow-black/80 backdrop-blur-xl sm:top-20"
              >
                <form
                  onSubmit={handleSubmit}
                  className="flex h-12 items-center gap-2.5 border-b border-white/[0.08] px-4"
                >
                  <MagnifyingGlass
                    size={17}
                    weight="bold"
                    className="shrink-0 text-[#E5A93C]"
                    aria-hidden="true"
                  />
                  <input
                    ref={inputRef}
                    type="search"
                    aria-label="Быстрый поиск фильмов"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Фильм, режиссёр, актёр..."
                    className="min-w-0 flex-1 bg-transparent text-sm text-[#F5F5F7] placeholder:text-[#8E8E98] focus:outline-none"
                  />
                  {isFetching && (
                    <span className="font-mono text-[10px] text-[#E5A93C]">
                      Поиск...
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label="Закрыть поиск"
                    onClick={() => {
                      if (query) {
                        setQuery("");
                        inputRef.current?.focus();
                      } else {
                        setIsOpen(false);
                      }
                    }}
                    className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-full bg-white/[0.06] text-[#8E8E98] hover:bg-white/[0.12] hover:text-[#F5F5F7]"
                  >
                    <X size={14} weight="bold" aria-hidden="true" />
                  </button>
                </form>

                <div className="p-2.5">
                  <div className="mb-1.5 px-2 text-[11px] font-medium text-[#8E8E98]">
                    {debouncedQuery ? "Результаты поиска" : "Популярное в каталоге"}
                  </div>

                  {liveResults && liveResults.items.length > 0 ? (
                    <div className="space-y-1">
                      {liveResults.items.map((m) => (
                        <Link
                          key={m.id}
                          href={`/movies/${m.slug}`}
                          onClick={() => setIsOpen(false)}
                          className="group flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-white/[0.06]"
                        >
                          <img
                            src={m.posterUrl || "/posters/default.svg"}
                            alt={m.title}
                            className="h-12 w-8 shrink-0 rounded-md object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-[#F5F5F7] group-hover:text-[#E5A93C]">
                              {m.title}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] text-[#8E8E98] tabular-nums">
                              <span className="inline-flex items-center gap-0.5 text-[#E5A93C]">
                                <Star size={10} weight="fill" aria-hidden="true" />
                                {m.averageRating.toFixed(1)}
                              </span>
                              <span>·</span>
                              <span>{m.releaseYear}</span>
                              <span>·</span>
                              <span>{formatDuration(m.durationMinutes)}</span>
                            </p>
                          </div>
                          <span className="font-mono text-[11px] font-medium text-[#D4D4DC] tabular-nums">
                            {formatRub(m.rentalPrice)}
                          </span>
                        </Link>
                      ))}

                      <Link
                        href={
                          debouncedQuery
                            ? `/catalog?q=${encodeURIComponent(debouncedQuery)}`
                            : "/catalog"
                        }
                        onClick={() => setIsOpen(false)}
                        className="mt-1 flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#0C0C0F] px-3 py-2 text-xs font-medium text-[#E5A93C] hover:bg-white/[0.05]"
                      >
                        <span>Открыть все результаты в каталоге</span>
                        <ArrowRight size={13} weight="bold" aria-hidden="true" />
                      </Link>
                    </div>
                  ) : (
                    <p className="px-3 py-6 text-center text-xs text-[#8E8E98]">
                      Ничего не найдено по запросу «{debouncedQuery}»
                    </p>
                  )}
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
