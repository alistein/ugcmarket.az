"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Underline tabs inside a detail (creator / brand / user sheet, Review detail). No animation on switching
 * (high-frequency tool). The open tab lives in the URL, so the caller passes `value` and `onChange`.
 */
export function UnderlineTabs<T extends string>({
  label,
  value,
  onChange,
  items,
  className,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  items: readonly { value: T; label: ReactNode; count?: ReactNode }[];
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={cn("flex gap-x-[22px]", className)}>
      {items.map((it) => {
        const on = it.value === value;
        return (
          <button
            key={it.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(it.value)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 px-0.5 text-sm font-medium transition-colors",
              "max-md:h-11 max-md:touch-manipulation max-md:select-none",
              on
                ? "text-foreground shadow-[inset_0_-2px_0_var(--foreground)]"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {it.label}
            {it.count != null && (
              <span className="text-[13px] font-medium text-muted-foreground tabular-nums">{it.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
