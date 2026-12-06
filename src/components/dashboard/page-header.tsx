"use client";

import type { ReactNode } from "react";
import { formatNumber } from "./format";
import { cn } from "@/lib/utils";

/**
 * Page title (30px), optional count in muted grey next to it, and a right slot (search, period switch...).
 * Phones: 24px title; the right slot wraps onto its own full-width row under the title.
 */
export function PageHeader({
  title,
  count,
  children,
  inline = false,
}: {
  title: ReactNode;
  /** Put the slot right after the title on every screen (a single small control, e.g. a switch). */
  inline?: boolean;
  count?: number | null;
  /** Right side: SearchInput, SegmentedControl, buttons. Pushed to the right edge. */
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <div className="flex min-w-0 items-baseline gap-2.5">
        <h1 className="m-0 text-[30px] leading-[1.2] font-semibold tracking-[-0.025em] max-md:text-2xl">
          {title}
        </h1>
        {count !== undefined && count !== null && (
          <span className="text-[30px] leading-[1.2] font-medium tracking-[-0.025em] text-muted-foreground tabular-nums max-md:text-2xl">
            {formatNumber(count)}
          </span>
        )}
      </div>
      {children && (
        <div
          className={cn(
            "flex flex-wrap items-center gap-2.5",
            inline ? "self-center" : "ml-auto max-md:ml-0 max-md:w-full",
          )}
        >
          {children}
        </div>
      )}
    </header>
  );
}
