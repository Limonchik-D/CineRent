"use client";

import {
  CheckCircle,
  CreditCard,
  Play,
  Ticket,
  Wallet,
  WarningCircle,
} from "@phosphor-icons/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError } from "@/lib/api/client";
import { ordersApi } from "@/lib/api/endpoints";
import type {
  AccessType,
  CheckoutResponse,
  MovieDetailDto,
  OrderPreviewResponse,
  PaymentProvider,
} from "@/lib/types/api";
import { formatRub } from "@/lib/utils/format";
import { useAuthStore } from "@/stores/auth-store";

export function CheckoutModal({
  movie,
  accessType,
  open,
  onOpenChange,
}: {
  movie: MovieDetailDto;
  accessType: AccessType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);

  const [provider, setProvider] = useState<PaymentProvider>("DemoCard");
  const [promoCode, setPromoCode] = useState("");
  const [preview, setPreview] = useState<OrderPreviewResponse | null>(null);
  const [promoMsg, setPromoMsg] = useState<string | null>(null);
  const [simulateFail, setSimulateFail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<CheckoutResponse | null>(null);

  const { data: stripeStatus } = useQuery({
    queryKey: ["stripe-status"],
    queryFn: () => ordersApi.getStripeStatus(),
    enabled: open,
  });

  const handleStripeCheckout = async () => {
    if (!accessToken) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await ordersApi.createStripeSession(
        {
          movieId: movie.id,
          accessType,
          provider,
          promoCode: promoCode.trim() || undefined,
        },
        accessToken
      );
      window.location.href = res.checkoutUrl;
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : "Ошибка перехода в Stripe."
      );
      setSubmitting(false);
    }
  };

  const basePrice =
    accessType === "Rent" ? movie.rentalPrice : movie.purchasePrice;
  const totalAmount = preview ? preview.totalAmount : basePrice;

  const handleApplyPromo = async () => {
    if (!accessToken) return;
    setErrorMsg(null);
    setPromoMsg(null);
    try {
      const res = await ordersApi.preview(
        {
          movieId: movie.id,
          accessType,
          promoCode: promoCode.trim() || undefined,
        },
        accessToken
      );
      setPreview(res);
      if (res.promoApplied) {
        setPromoMsg(`Скидка применена: −${formatRub(res.discountAmount)}`);
      } else if (res.promoRejectionReason) {
        setPromoMsg(res.promoRejectionReason);
      }
    } catch (err) {
      setPromoMsg(
        err instanceof ApiError ? err.message : "Не удалось проверить промокод."
      );
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await ordersApi.checkout(
        {
          movieId: movie.id,
          accessType,
          provider,
          promoCode: promoCode.trim() || undefined,
          simulatePaymentFailure: simulateFail,
        },
        accessToken
      );
      setResult(res);
      if (res.status === "Paid") {
        await queryClient.invalidateQueries({ queryKey: ["movie-detail"] });
        await queryClient.invalidateQueries({ queryKey: ["my-orders"] });
        await queryClient.invalidateQueries({ queryKey: ["my-notifications"] });
      } else {
        setErrorMsg(res.message);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : "Ошибка при оформлении заказа."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) {
      setResult(null);
      setErrorMsg(null);
      setPromoMsg(null);
      setPreview(null);
      setSimulateFail(false);
    }
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg border-white/[0.1] bg-[#121216] text-[#F4F4F6]">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-bold">
            {result?.status === "Paid" ? "Доступ открыт" : "Оплата доступа"}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#8E8E98]">
            Тестовый шлюз — деньги с карты не списываются.
          </DialogDescription>
        </DialogHeader>

        {result?.status === "Paid" ? (
          <div className="space-y-5 py-4 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-[#E5A93C]/30 bg-[#E5A93C]/10 text-[#E5A93C]">
              <CheckCircle weight="fill" className="h-7 w-7" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-medium text-[#F4F4F6]">
                {result.message}
              </p>
              <p className="mt-1.5 text-xs text-[#8E8E98]">
                Квитанция{" "}
                <strong className="font-mono text-[#F4F4F6]">
                  {result.receiptNumber}
                </strong>{" "}
                ·{" "}
                <strong className="font-mono text-[#F4F4F6] tabular-nums">
                  {formatRub(result.totalAmount)}
                </strong>
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                href={`/watch/${movie.slug}`}
                onClick={() => handleClose(false)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-5 py-2.5 text-xs font-semibold text-[#08080A] hover:bg-[#EEB952]"
              >
                <Play weight="fill" className="h-3.5 w-3.5" aria-hidden="true" />
                Смотреть фильм
              </Link>
              <button
                type="button"
                onClick={() => handleClose(false)}
                className="cursor-pointer rounded-lg border border-white/[0.1] bg-[#1A1A20] px-4 py-2.5 text-xs font-medium text-[#F4F4F6] hover:bg-white/[0.08]"
              >
                Закрыть
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCheckout} className="space-y-5">
            <div className="flex items-center gap-4 border-y border-white/[0.08] py-3.5">
              <img
                src={movie.posterUrl || "/posters/default.svg"}
                alt={movie.title}
                className="h-20 w-14 rounded-md border border-white/[0.1] object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[#F4F4F6]">
                  {movie.title}
                </p>
                <p className="mt-0.5 text-xs text-[#8E8E98]">
                  {accessType === "Rent"
                    ? `Аренда на ${movie.rentalDurationHours} ч`
                    : "Покупка фильма"}
                </p>
              </div>
              <strong className="font-mono text-base font-semibold text-[#F4F4F6] tabular-nums">
                {formatRub(basePrice)}
              </strong>
            </div>

            <fieldset className="space-y-2">
              <legend className="text-xs font-medium text-[#D4D4DC]">
                Способ оплаты
              </legend>
              <div className="grid grid-cols-2 gap-2.5">
                <label
                  className={`flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-xs font-medium ${
                    provider === "DemoCard"
                      ? "border-[#E5A93C] bg-[#1A1A20] text-[#F4F4F6]"
                      : "border-white/[0.08] bg-[#0C0C0F] text-[#D4D4DC]"
                  }`}
                >
                  <input
                    type="radio"
                    name="provider"
                    checked={provider === "DemoCard"}
                    onChange={() => setProvider("DemoCard")}
                    className="accent-[#E5A93C]"
                  />
                  <CreditCard
                    weight={provider === "DemoCard" ? "fill" : "regular"}
                    className="h-4 w-4 text-[#E5A93C]"
                    aria-hidden="true"
                  />
                  Карта
                </label>

                <label
                  className={`flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-xs font-medium ${
                    provider === "DemoWallet"
                      ? "border-[#E5A93C] bg-[#1A1A20] text-[#F4F4F6]"
                      : "border-white/[0.08] bg-[#0C0C0F] text-[#D4D4DC]"
                  }`}
                >
                  <input
                    type="radio"
                    name="provider"
                    checked={provider === "DemoWallet"}
                    onChange={() => setProvider("DemoWallet")}
                    className="accent-[#E5A93C]"
                  />
                  <Wallet
                    weight={provider === "DemoWallet" ? "fill" : "regular"}
                    className="h-4 w-4 text-[#E5A93C]"
                    aria-hidden="true"
                  />
                  Кошелёк
                </label>
              </div>
            </fieldset>

            <div>
              <label
                htmlFor="checkout-promo"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#D4D4DC]"
              >
                <Ticket weight="regular" className="h-3.5 w-3.5 text-[#E5A93C]" aria-hidden="true" />
                Промокод (WELCOME20 или WEEKEND100)
              </label>
              <div className="flex gap-2">
                <input
                  id="checkout-promo"
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  placeholder="Код скидки"
                  className="h-10 flex-1 rounded-lg border border-white/[0.1] bg-[#0C0C0F] px-3 font-mono text-xs uppercase text-[#F4F4F6] placeholder:font-sans placeholder:normal-case placeholder:text-[#666670] focus:border-[#E5A93C] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleApplyPromo()}
                  className="cursor-pointer rounded-lg border border-white/[0.12] bg-[#1A1A20] px-4 text-xs font-medium text-[#F4F4F6] hover:bg-white/[0.08]"
                >
                  Применить
                </button>
              </div>
              {promoMsg && (
                <p
                  aria-live="polite"
                  className={`mt-1.5 text-xs ${
                    preview?.promoApplied ? "text-emerald-400" : "text-[#E5A93C]"
                  }`}
                >
                  {promoMsg}
                </p>
              )}
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-[#8E8E98]">
              <input
                type="checkbox"
                checked={simulateFail}
                onChange={(e) => setSimulateFail(e.target.checked)}
                className="accent-[#E5A93C]"
              />
              Симулировать сбой оплаты (тест отката)
            </label>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300"
              >
                <WarningCircle weight="fill" className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-white/[0.08] pt-4">
              <span className="text-xs text-[#8E8E98]">К оплате</span>
              <strong className="font-mono text-xl font-semibold text-[#F4F4F6] tabular-nums">
                {formatRub(totalAmount)}
              </strong>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="h-11 w-full cursor-pointer rounded-lg bg-[#E5A93C] text-xs font-semibold text-[#08080A] transition-colors hover:bg-[#EEB952] disabled:opacity-60"
            >
              {submitting
                ? "Проводим оплату..."
                : `Оплатить ${formatRub(totalAmount)}`}
            </button>

            {stripeStatus?.configured && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleStripeCheckout()}
                className="h-10 w-full cursor-pointer rounded-lg border border-white/[0.12] bg-[#1A1A20] text-xs font-medium text-[#F4F4F6] hover:bg-white/[0.08]"
              >
                Оплатить через Stripe (Test Mode)
              </button>
            )}
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
