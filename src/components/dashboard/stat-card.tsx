"use client";

import type { ReactNode } from "react";
import { formatNumber } from "./format";
import { cn } from "@/lib/utils";
import { Card } from "./card";
import { CountUp } from "./count-up";

/** Joy tints, plus `grey` for a neutral tile next to tinted ones. */
export type Tint = "brand" | "sky" | "mint" | "sun" | "rose" | "grey";

const TILE: Record<Tint, string> = {
  brand: "bg-brand-soft text-brand-ink",
  sky: "bg-sky text-sky-ink",
  mint: "bg-mint text-mint-ink",
  sun: "bg-sun text-sun-ink",
  rose: "bg-rose text-rose-ink",
  grey: "bg-secondary text-muted-foreground",
};

/** Small tinted icon tile (32px, 10px radius): allowed as a label, like avatar tones. */
export function IconTile({
  tint,
  children,
  className,
}: {
  tint: Tint;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-[10px] [&_svg]:size-[18px]",
        TILE[tint],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Overview stat card: icon tile + label, big number, chart on the right (e.g. a DotSparkline). */
export function StatCard({
  icon,
  tint,
  label,
  value,
  chart,
  below,
  countUp = false,
  className,
}: {
  icon: ReactNode;
  tint: Tint;
  label: ReactNode;
  value: number | string;
  chart?: ReactNode;
  /** Optional line under the number (change figure). */
  below?: ReactNode;
  /** Overview only: a numeric value counts up from 0 once, on mount. */
  countUp?: boolean;
  /** Extra classes for the card (e.g. phone padding). */
  className?: string;
}) {
  return (
    <Card as="article" padding="none" className={cn("gap-3.5 px-[22px] py-5", className)}>
      <div className="flex items-center gap-2.5">
        <IconTile tint={tint}>{icon}</IconTile>
        <span className="font-medium">{label}</span>
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-[30px] leading-[1.1] font-semibold tracking-[-0.025em] tabular-nums">
            {typeof value !== "number" ? value : countUp ? <CountUp value={value} /> : formatNumber(value)}
          </span>
          {below}
        </div>
        {chart}
      </div>
    </Card>
  );
}
