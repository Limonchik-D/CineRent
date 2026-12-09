"use client";

import { Star } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function StarRatingPicker({
  value,
  onChange,
  max = 10,
  label = "Оценка фильма",
}: {
  value: number;
  onChange: (rating: number) => void;
  max?: number;
  label?: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const displayValue = hovered ?? value;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[#D4D4DC]">{label}</span>
        <motion.span
          key={displayValue}
          initial={{ scale: 0.85, opacity: 0.6 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 500, damping: 28 }}
          className="inline-flex items-center gap-1 rounded-full border border-[#E5A93C]/35 bg-[#E5A93C]/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#E5A93C] tabular-nums"
        >
          {displayValue} / {max}
        </motion.span>
      </div>

      <div
        role="radiogroup"
        aria-label={label}
        onMouseLeave={() => setHovered(null)}
        className="flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.1] bg-[#0C0C0F] p-2.5"
      >
        {Array.from({ length: max }, (_, idx) => {
          const score = idx + 1;
          const active = score <= displayValue;
          const isTarget = score === displayValue;
          return (
            <motion.button
              key={score}
              type="button"
              role="radio"
              aria-checked={value === score}
              aria-label={`Оценка ${score} из ${max}`}
              onMouseEnter={() => setHovered(score)}
              onFocus={() => setHovered(score)}
              onBlur={() => setHovered(null)}
              onClick={() => onChange(score)}
              whileHover={{ scale: 1.24, y: -2 }}
              whileTap={{ scale: 0.92 }}
              transition={{ type: "spring", stiffness: 480, damping: 22 }}
              className={cn(
                "relative grid h-8 w-8 cursor-pointer place-items-center rounded-lg transition-colors focus-visible:outline-none",
                active ? "text-[#E5A93C]" : "text-[#42424C] hover:text-[#8E8E98]"
              )}
            >
              <Star
                size={20}
                weight={active ? "fill" : "regular"}
                className={cn(
                  "transition-all duration-150",
                  isTarget && "drop-shadow-[0_0_8px_rgba(229,169,60,0.55)]"
                )}
                aria-hidden="true"
              />
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
