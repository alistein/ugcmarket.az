"use client";

import { cn } from "@/lib/utils";

/**
 * Thin target bar (Statistics answer cards): `value / max`, at least a sliver so 0 is still visible.
 * `color` is a token, e.g. "var(--mint-ink)".
 */
export function Meter({
  value,
  max = 1,
  color = "var(--chart-1)",
  label,
  className,
}: {
  value: number;
  max?: number;
  color?: string;
  /** Accessible text, e.g. "64 / 100". */
  label: string;
  className?: string;
}) {
  const pct = max > 0 ? Math.max(3, Math.min(100, Math.round((value / max) * 100))) : 3;
  return (
    <div
      role="img"
      aria-label={label}
      className={cn("h-1.5 overflow-hidden rounded-full bg-muted", className)}
    >
      <span className="block h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}
