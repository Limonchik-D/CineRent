"use client";

import type { Icon as PhosphorIcon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export interface AnimatedTabItem {
  id: string;
  label: string;
  icon: PhosphorIcon;
  badge?: number;
}

export function AnimatedTabsBar({
  tabs,
  activeId,
  onChange,
  className,
}: {
  tabs: AnimatedTabItem[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label="Разделы"
      className={cn("flex flex-wrap items-center gap-2", className)}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = tab.id === activeId;
        return (
          <motion.button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            layout
            onClick={() => onChange(tab.id)}
            transition={{
              layout: {
                type: "spring",
                damping: 24,
                stiffness: 280,
              },
            }}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer min-h-[40px]",
              isActive
                ? "border-[#E5A93C]/50 bg-[#1A1A20] text-[#F5F5F7]"
                : "border-white/[0.08] bg-[#121216] text-[#8E8E98] hover:border-white/20 hover:text-[#F5F5F7]"
            )}
          >
            <Icon
              size={16}
              weight={isActive ? "fill" : "regular"}
              className={isActive ? "text-[#E5A93C]" : "text-[#8E8E98]"}
              aria-hidden="true"
            />
            <span className="whitespace-nowrap">{tab.label}</span>
            {typeof tab.badge === "number" && tab.badge > 0 && (
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums",
                  isActive
                    ? "bg-[#E5A93C] text-[#08080A]"
                    : "bg-white/10 text-[#F5F5F7]"
                )}
              >
                {tab.badge}
              </span>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}
