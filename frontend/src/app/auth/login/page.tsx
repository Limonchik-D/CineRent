"use client";

import { Eye, EyeSlash, Key, ShieldCheck } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CineHeader } from "@/components/layout/cine-header";
import { Footer } from "@/components/layout/footer";
import { BorderBeam } from "@/components/ui/border-beam";
import { TransitionPanel } from "@/components/ui/transition-panel";
import { ApiError } from "@/lib/api/client";
import { authApi } from "@/lib/api/endpoints";
import { useAuthStore } from "@/stores/auth-store";

export default function LoginPage() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [needs2Fa, setNeeds2Fa] = useState(false);
  const [twoFaCode, setTwoFaCode] = useState("");
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await authApi.login({ email, password });
      if (res.requiresTwoFactor) {
        setNeeds2Fa(true);
        setDevCodeHint(res.devTwoFactorCode);
      } else if (res.accessToken && res.user) {
        setSession(res.accessToken, res.refreshToken, res.user);
        router.push("/account");
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось войти.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2Fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await authApi.verifyTwoFactor({ email, code: twoFaCode });
      if (res.accessToken && res.user) {
        setSession(res.accessToken, res.refreshToken, res.user);
        router.push("/account");
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Неверный код 2FA.");
    } finally {
      setLoading(false);
    }
  };

  const handleDemoOAuth = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await authApi.demoOAuth({
        provider: "GoogleDemo",
        email: "oleg@cinerent.local",
        displayName: "Олег Ткаченко",
      });
      if (res.accessToken && res.user) {
        setSession(res.accessToken, res.refreshToken, res.user);
        router.push("/account");
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Ошибка входа.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <CineHeader />
      <main
        id="main-content"
        className="flex flex-1 items-center justify-center px-4 py-14"
      >
        <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121216] p-7 sm:p-9">
          <BorderBeam
            size={120}
            duration={9}
            colorFrom="#E5A93C"
            colorTo="#F5D08A"
          />
          <h1 className="font-display text-2xl font-bold text-[#F4F4F6] sm:text-3xl">
            {needs2Fa ? "Подтверждение 2FA" : "Вход"}
          </h1>
          <p className="mt-1.5 text-xs text-[#8E8E98]">
            {needs2Fa
              ? "Введите 6-значный код."
              : "Доступ к вашим арендам и коллекции."}
          </p>

          <TransitionPanel
            activeIndex={needs2Fa ? 1 : 0}
            transition={{ duration: 0.22, ease: "easeOut" }}
            variants={{
              enter: { opacity: 0, x: 12 },
              center: { opacity: 1, x: 0 },
              exit: { opacity: 0, x: -12 },
            }}
          >
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1.5 block text-xs font-medium text-[#D4D4DC]"
                >
                  Почта
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(null);
                  }}
                  placeholder="oleg@cinerent.local"
                  className="h-11 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3.5 text-sm text-[#F4F4F6] placeholder:text-[#666670] focus:border-[#E5A93C] focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="text-xs font-medium text-[#D4D4DC]"
                  >
                    Пароль
                  </label>
                  <Link
                    href="/auth/reset-password"
                    className="text-[11px] font-medium text-[#E5A93C] hover:underline"
                  >
                    Забыли пароль?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError(null);
                    }}
                    className="h-11 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] pr-11 pl-3.5 text-sm text-[#F4F4F6] focus:border-[#E5A93C] focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={
                      showPassword ? "Скрыть пароль" : "Показать пароль"
                    }
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-2 text-[#8E8E98] hover:text-[#F4F4F6]"
                  >
                    {showPassword ? (
                      <EyeSlash weight="regular" className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye weight="regular" className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="h-11 w-full cursor-pointer rounded-lg bg-[#E5A93C] text-xs font-semibold text-[#08080A] transition-colors hover:bg-[#EEB952] disabled:opacity-60"
              >
                {loading ? "Входим..." : "Войти"}
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => void handleDemoOAuth()}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/[0.1] bg-[#1A1A20] text-xs font-medium text-[#F4F4F6] transition-colors hover:bg-white/[0.08]"
              >
                <Key weight="regular" className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
                Демо-вход (OAuth)
              </button>

              <div className="rounded-lg border border-white/[0.08] bg-[#0C0C0F] p-3 text-[11px] text-[#8E8E98]">
                <p className="font-medium text-[#D4D4DC]">Тестовые профили:</p>
                <button
                  type="button"
                  onClick={() => {
                    setEmail("oleg@cinerent.local");
                    setPassword("User1234!");
                  }}
                  className="mt-1.5 block cursor-pointer text-left font-mono text-[#E5A93C] hover:underline"
                >
                  oleg@cinerent.local / User1234!
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail("admin@cinerent.local");
                    setPassword("Admin123!");
                  }}
                  className="mt-1 block cursor-pointer text-left font-mono text-[#D4D4DC] hover:underline"
                >
                  admin@cinerent.local / Admin123!
                </button>
              </div>
            </form>
            <form onSubmit={handleVerify2Fa} className="mt-6 space-y-4">
              {devCodeHint && (
                <div className="rounded-lg border border-[#E5A93C]/30 bg-[#E5A93C]/10 p-3 text-xs text-[#F4F4F6]">
                  <ShieldCheck weight="fill" className="mr-1.5 inline h-4 w-4 text-[#E5A93C]" />
                  Код для проверки:{" "}
                  <strong className="font-mono text-[#E5A93C]">
                    {devCodeHint}
                  </strong>
                </div>
              )}

              <div>
                <label
                  htmlFor="login-2fa"
                  className="mb-1.5 block text-xs font-medium text-[#D4D4DC]"
                >
                  Код подтверждения (6 цифр)
                </label>
                <input
                  id="login-2fa"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={twoFaCode}
                  onChange={(e) => setTwoFaCode(e.target.value)}
                  className="h-12 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3.5 text-center font-mono text-lg tracking-[0.35em] text-[#F4F4F6] focus:border-[#E5A93C] focus:outline-none"
                />
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="h-11 w-full cursor-pointer rounded-lg bg-[#E5A93C] text-xs font-semibold text-[#08080A] hover:bg-[#EEB952]"
              >
                Подтвердить
              </button>
            </form>
          </TransitionPanel>

          <p className="mt-6 text-center text-xs text-[#8E8E98]">
            Нет аккаунта?{" "}
            <Link
              href="/auth/register"
              className="font-medium text-[#E5A93C] hover:underline"
            >
              Зарегистрироваться
            </Link>
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
