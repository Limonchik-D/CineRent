"use client";

import { CheckCircle, Eye, EyeSlash } from "@phosphor-icons/react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CineHeader } from "@/components/layout/cine-header";
import { Footer } from "@/components/layout/footer";
import { BorderBeam } from "@/components/ui/border-beam";
import { TransitionPanel } from "@/components/ui/transition-panel";
import { ApiError } from "@/lib/api/client";
import { authApi } from "@/lib/api/endpoints";
import { useAuthStore } from "@/stores/auth-store";

export default function RegisterPage() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [step, setStep] = useState<"register" | "verify">("register");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const passwordStrength = useMemo(() => {
    if (!password) return { score: 0, label: "", color: "bg-white/10" };
    let score = 0;
    if (password.length >= 8) score++;
    if (/[A-ZА-ЯЁ0-9]/.test(password)) score++;
    if (/[^A-Za-zА-Яа-яЁё0-9]/.test(password) && password.length >= 10) score++;
    if (score <= 1) return { score: 33, label: "Слабый", color: "bg-red-400" };
    if (score === 2) return { score: 66, label: "Средний", color: "bg-[#E5A93C]" };
    return { score: 100, label: "Надёжный", color: "bg-emerald-400" };
  }, [password]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await authApi.register({ displayName, email, password });
      setDevCode(res.devVerificationCode);
      setStep("verify");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Ошибка регистрации.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await authApi.verifyEmail({ email, code });
      const loginRes = await authApi.login({ email, password });
      if (loginRes.accessToken && loginRes.user) {
        setSession(loginRes.accessToken, loginRes.refreshToken, loginRes.user);
        router.push("/account");
      } else {
        router.push("/auth/login");
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Неверный код подтверждения."
      );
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

          <div className="mb-4 flex items-center gap-2 font-mono text-[11px] text-[#8E8E98]">
            <span
              className={`inline-flex h-5 items-center rounded-full px-2 ${
                step === "register"
                  ? "bg-[#E5A93C] font-semibold text-[#08080A]"
                  : "bg-white/[0.06] text-[#8E8E98]"
              }`}
            >
              1 · Данные
            </span>
            <span className="h-px w-4 bg-white/15" />
            <span
              className={`inline-flex h-5 items-center rounded-full px-2 ${
                step === "verify"
                  ? "bg-[#E5A93C] font-semibold text-[#08080A]"
                  : "bg-white/[0.06] text-[#8E8E98]"
              }`}
            >
              2 · Подтверждение
            </span>
          </div>

          <h1 className="font-display text-2xl font-bold text-[#F4F4F6] sm:text-3xl">
            {step === "register" ? "Регистрация" : "Подтверждение почты"}
          </h1>

          <TransitionPanel
            activeIndex={step === "register" ? 0 : 1}
            transition={{ duration: 0.22, ease: "easeOut" }}
            variants={{
              enter: { opacity: 0, x: 14 },
              center: { opacity: 1, x: 0 },
              exit: { opacity: 0, x: -14 },
            }}
          >
            <form onSubmit={handleRegister} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="reg-name"
                  className="mb-1.5 block text-xs font-medium text-[#D4D4DC]"
                >
                  Имя
                </label>
                <input
                  id="reg-name"
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Иван Иванов"
                  className="h-11 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3.5 text-sm text-[#F4F4F6] placeholder:text-[#666670] focus:border-[#E5A93C] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="mb-1.5 block text-xs font-medium text-[#D4D4DC]"
                >
                  Почта
                </label>
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3.5 text-sm text-[#F4F4F6] focus:border-[#E5A93C] focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="reg-password"
                    className="text-xs font-medium text-[#D4D4DC]"
                  >
                    Пароль (от 8 символов)
                  </label>
                  {password && (
                    <span className="font-mono text-[10px] text-[#8E8E98]">
                      {passwordStrength.label}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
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
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/[0.07]">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${passwordStrength.score}%` }}
                    transition={{ type: "spring", stiffness: 280, damping: 28 }}
                    className={`h-full rounded-full ${passwordStrength.color}`}
                  />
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
                className="h-11 w-full cursor-pointer rounded-lg bg-[#E5A93C] text-xs font-semibold text-[#08080A] hover:bg-[#EEB952]"
              >
                {loading ? "Создаём..." : "Создать аккаунт"}
              </button>
            </form>

            <form onSubmit={handleVerify} className="mt-6 space-y-4">
              {devCode && (
                <div className="rounded-lg border border-[#E5A93C]/30 bg-[#E5A93C]/10 p-3 text-xs text-[#F4F4F6]">
                  <CheckCircle weight="fill" className="mr-1.5 inline h-4 w-4 text-[#E5A93C]" />
                  Код для проверки:{" "}
                  <strong className="font-mono text-[#E5A93C]">{devCode}</strong>
                </div>
              )}

              <div>
                <label
                  htmlFor="verify-code"
                  className="mb-1.5 block text-xs font-medium text-[#D4D4DC]"
                >
                  Код из письма (6 цифр)
                </label>
                <input
                  id="verify-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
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
            Уже есть аккаунт?{" "}
            <Link
              href="/auth/login"
              className="font-medium text-[#E5A93C] hover:underline"
            >
              Войти
            </Link>
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
