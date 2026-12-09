"use client";

import {
  HaloSelect,
  HaloSelectContent,
  HaloSelectItem,
  HaloSelectTrailingIndicator,
  HaloSelectTrigger,
  HaloSelectValue,
  type PolishedSelectItem,
} from "@/components/ui/halo-select";

export function CinemaSelect({
  items,
  value,
  onChange,
  placeholder,
  ariaLabel,
  id,
}: {
  items: PolishedSelectItem[];
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
  id?: string;
}) {
  const selectedItem = items.find((i) => i.value === value) ?? null;

  return (
    <HaloSelect
      id={id}
      items={items}
      value={selectedItem}
      placeholder={placeholder}
      translucent={false}
      onValueChange={(next) => {
        const picked = next as PolishedSelectItem | null;
        onChange(picked?.value ?? "");
      }}
    >
      <HaloSelectTrigger
        aria-label={ariaLabel}
        className="min-h-8 rounded-full border border-white/[0.1] bg-[#08080A] px-3 py-1 text-xs text-[#F5F5F7]"
      >
        <HaloSelectValue className="text-xs font-medium text-[#F5F5F7]" />
        <HaloSelectTrailingIndicator />
      </HaloSelectTrigger>

      <HaloSelectContent className="z-50 min-w-[155px] border-white/[0.1] bg-[#121216]/98 text-[#F5F5F7]">
        {items.map((item, idx) => (
          <HaloSelectItem
            key={item.value || `empty-${idx}`}
            value={item}
            index={idx}
            className="min-h-8 rounded-lg px-2.5 py-1.5 text-xs text-[#D4D4DC] data-highlighted:bg-[#E5A93C]/15 data-highlighted:text-[#E5A93C]"
          >
            {item.label}
          </HaloSelectItem>
        ))}
      </HaloSelectContent>
    </HaloSelect>
  );
}
