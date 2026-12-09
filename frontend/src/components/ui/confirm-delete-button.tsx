"use client";

import { ArrowCounterClockwise, Trash } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export function ConfirmDeleteButton({
  label = "Удалить",
  confirmLabel = "Отменить",
  countdownSeconds = 4,
  disabled = false,
  onConfirm,
  className,
}: {
  label?: string;
  confirmLabel?: string;
  countdownSeconds?: number;
  disabled?: boolean;
  onConfirm: () => void | Promise<void>;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);
  const [count, setCount] = useState(countdownSeconds);

  useEffect(() => {
    if (!armed) return;
    if (count <= 0) {
      const doneTimer = setTimeout(() => {
        setArmed(false);
        void onConfirm();
      }, 0);
      return () => clearTimeout(doneTimer);
    }
    const timer = setTimeout(() => setCount((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [armed, count, onConfirm]);

  return (
    <AnimatePresence mode="popLayout" initial={false}>
      {!armed ? (
        <motion.button
          key="arm"
          type="button"
          disabled={disabled}
          onClick={() => {
            setCount(countdownSeconds);
            setArmed(true);
          }}
          whileTap={{ scale: 0.96 }}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ duration: 0.15 }}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#121216] px-3 py-1.5 text-xs font-semibold text-[#E5484D] hover:bg-[#E5484D]/15 disabled:opacity-50 cursor-pointer",
            className
          )}
        >
          <Trash size={14} weight="regular" aria-hidden="true" />
          <span>{label}</span>
        </motion.button>
      ) : (
        <motion.button
          key="cancel"
          type="button"
          onClick={() => setArmed(false)}
          whileTap={{ scale: 0.96 }}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ duration: 0.15 }}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg bg-[#E5484D] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer",
            className
          )}
        >
          <ArrowCounterClockwise size={14} weight="bold" aria-hidden="true" />
          <span>{confirmLabel}</span>
          <span className="rounded bg-black/25 px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
            {count}
          </span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
