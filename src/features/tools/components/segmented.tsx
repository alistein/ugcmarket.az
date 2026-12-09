"use client";

import { cn } from "@/lib/utils";

/**
 * One choice out of a few (format, follower group): pills in a muted track. Picking is frequent
 * and keyboard-reachable, so nothing moves; only colours change.
 */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("flex flex-wrap gap-1 rounded-[1.375rem] bg-muted p-1", className)}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-9 flex-1 rounded-full px-3.5 text-sm font-medium whitespace-nowrap tabular-nums transition-colors outline-none focus-visible:ring-4 focus-visible:ring-ring/25",
              on
                ? "bg-card text-foreground shadow-(--shadow-soft)"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
