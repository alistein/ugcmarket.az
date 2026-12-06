"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Pill<V extends string> = { value: V; label: string; count?: number; avatar?: ReactNode };

/**
 * Single-select pill group (prototype Activity): the chosen pill is dark, the rest white with a hairline.
 * No motion on switching (high-frequency filter).
 * Phones: one row that scrolls sideways edge to edge, 36px pills with a 44px hit area.
 */
export function FilterPills<V extends string>({
  label,
  value,
  pills,
  onChange,
}: {
  label: string;
  value: V;
  pills: Pill<V>[];
  onChange: (value: V) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex flex-wrap gap-2 max-md:-mx-4 max-md:[scrollbar-width:none] max-md:flex-nowrap max-md:overflow-x-auto max-md:overscroll-x-contain max-md:px-4 max-md:py-1 max-md:[&::-webkit-scrollbar]:hidden"
    >
      {pills.map((p) => {
        const on = p.value === value;
        return (
          <button
            key={p.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(p.value)}
            className={cn(
              "inline-flex h-8 press items-center gap-1.5 rounded-full pr-3 text-[13px] font-medium whitespace-nowrap",
              "max-md:relative max-md:h-9 max-md:shrink-0 max-md:touch-manipulation max-md:text-sm max-md:select-none max-md:before:absolute max-md:before:inset-x-0 max-md:before:-inset-y-1 max-md:before:content-['']",
              p.avatar ? "pl-1.5" : "pl-3.5",
              on ? "bg-foreground text-background" : "bg-card text-foreground shadow-control hover:bg-muted",
            )}
          >
            {p.avatar}
            <span>{p.label}</span>
            {p.count !== undefined && (
              <span className={cn("tabular-nums", on ? "text-background/70" : "text-muted-foreground")}>
                {p.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
