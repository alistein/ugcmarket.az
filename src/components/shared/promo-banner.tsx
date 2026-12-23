import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The coral gradient card for the one thing that waits: a big number, what it counts, a line under it and
 * a white pill button. The brand's Əsas (applications) and the creator's Müraciətlərim (post links).
 */
export function PromoBanner({
  id,
  count,
  title,
  note,
  action,
  art,
  className,
}: {
  /** Id of the heading, which names the section. */
  id: string;
  count: number;
  /** Read on from the number: "müraciət gözləyir". */
  title: string;
  note: string;
  /** A Button with `PROMO_BUTTON`. */
  action: ReactNode;
  /** Decorative picture on the right. */
  art?: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn(
        "relative isolate overflow-hidden rounded-[22px] bg-linear-to-br from-[color-mix(in_oklch,var(--primary),black_6%)] via-primary to-[color-mix(in_oklch,var(--primary),white_28%)] p-7 text-primary-foreground max-md:p-5",
        className,
      )}
    >
      {/* Glass shapes: two soft rounded slabs drifting off the right edge. */}
      <span
        aria-hidden="true"
        className="absolute -top-20 right-24 -z-10 h-56 w-72 rotate-[-18deg] rounded-[56px] bg-white/10 max-md:right-[-6rem]"
      />
      <span
        aria-hidden="true"
        className="absolute -right-16 -bottom-24 -z-10 h-56 w-80 rotate-[14deg] rounded-[64px] bg-linear-to-br from-white/25 to-white/5 ring-1 ring-white/20 ring-inset"
      />
      <div className="flex items-center gap-6">
        <div className="flex min-w-0 flex-1 flex-col items-start">
          <h2 id={id} className="m-0 flex flex-wrap items-baseline gap-x-3 font-bold tracking-[-0.025em]">
            <span className="text-[64px] leading-none tracking-[-0.04em] tabular-nums max-md:text-5xl">
              {count}
            </span>
            <span className="text-[32px] leading-tight max-md:text-2xl">{title}</span>
          </h2>
          <p className="m-0 mt-1 text-sm text-pretty text-white/85 tabular-nums">{note}</p>
          {action}
        </div>
        {art}
      </div>
    </section>
  );
}

export const PROMO_BUTTON =
  "mt-6 h-11 bg-white px-5 text-primary shadow-(--shadow-raised) hover:bg-white/90 has-data-[icon=inline-end]:pr-5 max-md:px-5";
