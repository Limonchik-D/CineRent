import { FilmSlate } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-white/[0.08] bg-[#08080A]">
      <div className="mx-auto w-[min(100%-32px,1360px)] py-12">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Link
              href="/"
              className="font-display inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-[#F5F5F7]"
            >
              <span className="grid h-7 w-7 place-items-center rounded-md bg-[#E5A93C] text-[#08080A]">
                <FilmSlate size={15} weight="fill" aria-hidden="true" />
              </span>
              CineRent
            </Link>
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-[#8E8E98]">
              Цифровой прокат и покупка фильмов без подписки. Стриминг в 4K HDR с
              сохранением прогресса просмотра.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 font-mono text-[10px] text-[#8E8E98]">
              <span className="rounded-full border border-white/[0.08] bg-[#121216] px-2.5 py-1">
                4K UHD
              </span>
              <span className="rounded-full border border-white/[0.08] bg-[#121216] px-2.5 py-1">
                HDR10
              </span>
              <span className="rounded-full border border-white/[0.08] bg-[#121216] px-2.5 py-1">
                Full HD / 4K
              </span>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold text-[#F5F5F7]">Витрина</h2>
            <ul className="mt-3.5 space-y-2.5 text-xs text-[#8E8E98]">
              <li>
                <Link href="/catalog" className="hover:text-[#F5F5F7]">
                  Каталог фильмов
                </Link>
              </li>
              <li>
                <Link href="/premieres" className="hover:text-[#F5F5F7]">
                  Календарь премьер
                </Link>
              </li>
              <li>
                <Link
                  href="/catalog?sortBy=rating"
                  className="hover:text-[#F5F5F7]"
                >
                  Высокий рейтинг
                </Link>
              </li>
              <li>
                <Link
                  href="/catalog?sortBy=newest"
                  className="hover:text-[#F5F5F7]"
                >
                  Новые релизы
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold text-[#F5F5F7]">Кабинет</h2>
            <ul className="mt-3.5 space-y-2.5 text-xs text-[#8E8E98]">
              <li>
                <Link href="/account" className="hover:text-[#F5F5F7]">
                  Мои фильмы и аренды
                </Link>
              </li>
              <li>
                <Link
                  href="/account?tab=collections"
                  className="hover:text-[#F5F5F7]"
                >
                  Подборки и избранное
                </Link>
              </li>
              <li>
                <Link
                  href="/account?tab=payments"
                  className="hover:text-[#F5F5F7]"
                >
                  Чеки и платежи
                </Link>
              </li>
              <li>
                <Link href="/auth/login" className="hover:text-[#F5F5F7]">
                  Вход и регистрация
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold text-[#F5F5F7]">Условия</h2>
            <ul className="mt-3.5 space-y-2.5 text-xs text-[#8E8E98]">
              <li>Прокат на 48 часов</li>
              <li>Покупка фильма</li>
              <li>
                Промокод{" "}
                <span className="font-mono text-[#E5A93C]">WELCOME20</span>
              </li>
              <li>
                <Link href="/admin" className="hover:text-[#F5F5F7]">
                  Управление каталогом
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-3 border-t border-white/[0.06] pt-6 text-[11px] text-[#8E8E98] sm:flex-row sm:items-center">
          <div className="flex flex-col gap-1">
            <small className="font-mono">© 2026 CineRent</small>
            <span className="text-[10px] text-[#666670]">
              This product uses the TMDB API but is not endorsed or certified by TMDB.
            </span>
          </div>
          <span className="font-mono">₽ RUB · Full HD / 4K Streaming</span>
        </div>
      </div>
    </footer>
  );
}
