"use client";

import { CheckIcon } from "@solar-icons/react/linear/check";
import { cn } from "@/lib/utils";

/**
 * 16px table checkbox: `true`, `false` or "mixed" (some rows selected, header only).
 * Clicks and keys stay inside it, so a checkbox in a clickable row never opens the row.
 */
export function Checkbox({
  checked,
  onChange,
  label,
  className,
}: {
  checked: boolean | "mixed";
  onChange: (next: boolean) => void;
  /** Accessible name (the row name, or "select all"). */
  label: string;
  className?: string;
}) {
  const on = checked !== false;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onChange(checked !== true);
      }}
      onKeyDown={(e) => e.stopPropagation()}
      className={cn(
        "inline-flex size-4 shrink-0 items-center justify-center rounded-[5px] transition-colors outline-none focus-visible:ring-4 focus-visible:ring-ring/25",
        // The hit area is 28px (44px on phones) without changing the layout.
        "relative before:absolute before:-inset-1.5 before:content-[''] max-md:touch-manipulation max-md:before:-inset-3.5",
        on
          ? "bg-foreground text-background"
          : "bg-card shadow-[inset_0_0_0_1.5px_var(--border)] hover:shadow-[inset_0_0_0_1.5px_var(--muted-foreground)]",
        className,
      )}
    >
      {checked === true && <CheckIcon className="size-3" strokeWidth={2.5} />}
      {checked === "mixed" && <span aria-hidden="true" className="h-0.5 w-2 rounded-full bg-current" />}
    </button>
  );
}
