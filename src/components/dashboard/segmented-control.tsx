"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Segment<V extends string> = {
  value: V;
  label: ReactNode;
  /** Icon-only segments need an accessible label. */
  ariaLabel?: string;
  /** Series dot colour, e.g. "var(--chart-4)". */
  dot?: string;
};

/**
 * The pill switch from the prototype (periods, chart series, chart type). Muted track, the chosen segment
 * is a white pill. No animation on switching (high-frequency control).
 * Phones: 36px segments with a 44px hit area, 14px text.
 */
export function SegmentedControl<V extends string>({
  value,
  onChange,
  segments,
  label,
  className,
}: {
  value: V;
  onChange: (value: V) => void;
  segments: Segment<V>[];
  /** Group name, e.g. t("stats.period"). */
  label: string;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("inline-flex flex-wrap items-center gap-0.5 rounded-[18px] bg-muted p-[3px]", className)}
    >
      {segments.map((s) => {
        const on = s.value === value;
        const iconOnly = !!s.ariaLabel && typeof s.label !== "string";
        return (
          <button
            key={s.value}
            type="button"
            aria-pressed={on}
            aria-label={s.ariaLabel}
            title={s.ariaLabel}
            onClick={() => onChange(s.value)}
            className={cn(
              "inline-flex h-[30px] press items-center justify-center gap-1.5 rounded-full text-[13px] font-medium whitespace-nowrap",
              "max-md:relative max-md:h-9 max-md:touch-manipulation max-md:text-sm max-md:select-none max-md:before:absolute max-md:before:inset-x-0 max-md:before:-inset-y-1 max-md:before:content-['']",
              iconOnly ? "w-[34px] max-md:w-10" : s.dot ? "pr-3.5 pl-3" : "px-3.5",
              on
                ? "bg-card text-foreground shadow-[var(--shadow-soft),var(--hairline)]"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {s.dot && (
              <span aria-hidden="true" className="size-2 rounded-full" style={{ background: s.dot }} />
            )}
            {s.label}
          </button>
        );
      })}
    </div>
  );
}
