"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { PortfolioStats } from "@/schemas";
import { useCount, useFreshness } from "../hooks";

/**
 * What the numbers count (this page's videos, how many of them have numbers, or that brands' pages are left
 * out) and when they were checked.
 */
function Source({ stats: s, className }: { stats: PortfolioStats; className?: string }) {
  const t = useTranslations("portfolio.stats");
  const fresh = useFreshness(s.refreshed_at);
  const what = s.on_brand_pages
    ? t("ownOnly", { measured: s.measured })
    : s.measured < s.video_count
      ? t(s.metric === "views" ? "partialViews" : "partialLikes", { measured: s.measured })
      : t("source");
  return (
    <p className={cn("text-xs text-pretty text-muted-foreground", className)}>
      <span className="block">{what}</span>
      {fresh && <span className="block">{fresh}</span>}
    </p>
  );
}

/** The numbers, in the order every view shows them. How many videos there are is on the folder cards. */
function useRows(s: PortfolioStats) {
  const t = useTranslations("portfolio.stats");
  const count = useCount();
  return [
    [t(`${s.metric}.total`), count(s.total)],
    [t(`${s.metric}.average`), count(s.average)],
    [t(`${s.metric}.best`), count(s.best)],
  ];
}

/** Computers (founders, 2026-12-28: clean and minimal): a line each, name on the left, number on the right. */
export function StatsList({ stats: s }: { stats: PortfolioStats }) {
  const t = useTranslations("portfolio.stats");
  const rows = useRows(s);
  return (
    <section>
      <h2 className="text-[13px] font-medium tracking-normal text-muted-foreground shortest:sr-only">
        {t("title")}
      </h2>
      <dl className="mt-1 divide-y divide-foreground/[0.07] shortest:mt-0">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex items-baseline justify-between gap-4 py-2 short:py-1.5 shortest:py-1"
          >
            <dt className="text-sm first-letter:uppercase">{label}</dt>
            <dd className="text-[17px] leading-tight font-semibold tracking-[-0.02em] tabular-nums">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <Source stats={s} className="mt-1.5 shortest:mt-1" />
    </section>
  );
}

/**
 * Phones: one quiet line, the same for the owner and for brands (founders, 2026-12-28: simple, no big numbers).
 * Brands are also told what the numbers count and how old they are.
 */
export function StatsRow({ stats: s, source }: { stats: PortfolioStats; source: boolean }) {
  const t = useTranslations("portfolio.stats");
  const rows = useRows(s);
  return (
    <section>
      <h2 className="sr-only">{t("title")}</h2>
      <dl className="grid grid-cols-3 gap-1">
        {rows.map(([label, value]) => (
          <div key={label} className="flex min-w-0 flex-col-reverse justify-end">
            <dt className="text-xs leading-snug text-balance text-muted-foreground">{label}</dt>
            <dd className="text-base font-semibold tracking-[-0.01em] tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {source && <Source stats={s} className="mt-3" />}
    </section>
  );
}
