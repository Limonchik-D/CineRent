"use client";

import Link from "next/link";
import { useState } from "react";
import { CineHeader } from "@/components/layout/cine-header";
import { Footer } from "@/components/layout/footer";
import { ApiError } from "@/lib/api/client";
import { authApi } from "@/lib/api/endpoints";

export default function ResetPasswordPage() {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [devToken, setDevToken] = useState<string | null>(null);
  const [step, setStep] = useState<"request" | "confirm" | "done">("request");
  const [error, setError] = useState<string | null>(null);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await authApi.forgotPassword(email);
      setDevToken(res.devResetToken);
      setStep("confirm");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Ошибка запроса.");
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await authApi.resetPassword({ email, token, newPassword });
      setStep("done");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Ошибка сброса пароля.");
    }
  };

  return (
    <>
      <CineHeader />
      <main
        id="main-content"
        className="flex flex-1 items-center justify-center px-4 py-14"
      >
        <div className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#121216] p-7 sm:p-9">
          <h1 className="font-display text-2xl font-bold text-[#F4F4F6] sm:text-3xl">
            Сброс пароля
          </h1>

          {step === "request" && (
            <form onSubmit={handleRequest} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="reset-email"
                  className="mb-1.5 block text-xs font-medium text-[#D4D4DC]"
                >
                  Почта аккаунта
                </label>
                <input
                  id="reset-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3.5 text-sm text-[#F4F4F6] focus:border-[#E5A93C] focus:outline-none"
                />
              </div>
              {error && (
                <p role="alert" className="text-xs text-red-400">
                  {error}
                </p>
              )}
              <button
                type="submit"
                className="h-11 w-full cursor-pointer rounded-lg bg-[#E5A93C] text-xs font-semibold text-[#08080A] hover:bg-[#EEB952]"
              >
                Получить токен
              </button>
            </form>
          )}

          {step === "confirm" && (
            <form onSubmit={handleConfirm} className="mt-6 space-y-4">
              {devToken && (
                <div className="rounded-lg border border-[#E5A93C]/30 bg-[#E5A93C]/10 p-3 text-xs break-all text-[#F4F4F6]">
                  Токен для проверки:{" "}
                  <strong className="font-mono text-[#E5A93C]">
                    {devToken}
                  </strong>
                </div>
              )}
              <div>
                <label
                  htmlFor="reset-token"
                  className="mb-1.5 block text-xs font-medium text-[#D4D4DC]"
                >
                  Токен сброса
                </label>
                <input
                  id="reset-token"
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className="h-11 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3.5 font-mono text-xs text-[#F4F4F6] focus:border-[#E5A93C] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="reset-new-password"
                  className="mb-1.5 block text-xs font-medium text-[#D4D4DC]"
                >
                  Новый пароль (от 8 символов)
                </label>
                <input
                  id="reset-new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="h-11 w-full rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3.5 text-sm text-[#F4F4F6] focus:border-[#E5A93C] focus:outline-none"
                />
              </div>
              {error && (
                <p role="alert" className="text-xs text-red-400">
                  {error}
                </p>
              )}
              <button
                type="submit"
                className="h-11 w-full cursor-pointer rounded-lg bg-[#E5A93C] text-xs font-semibold text-[#08080A] hover:bg-[#EEB952]"
              >
                Сохранить пароль
              </button>
            </form>
          )}

          {step === "done" && (
            <div className="mt-6 space-y-4">
              <p className="text-sm font-medium text-emerald-400">
                Пароль обновлён.
              </p>
              <Link
                href="/auth/login"
                className="inline-flex h-11 items-center justify-center rounded-lg bg-[#E5A93C] px-5 text-xs font-semibold text-[#08080A] hover:bg-[#EEB952]"
              >
                Войти
              </Link>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
