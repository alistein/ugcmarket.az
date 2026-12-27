"use client";

import { Video01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { PortfolioStats, PortfolioVideo } from "@/schemas";
import { useCount, useFreshness } from "../hooks";

/** "Profilə yüklənmiş videolar üzrə · Instagram-dan, bu gün", and how many videos when some have no numbers. */
function Source({ stats: s, className }: { stats: PortfolioStats; className?: string }) {
  const t = useTranslations("portfolio.stats");
  const fresh = useFreshness(s.refreshed_at);
  const what =
    s.measured < s.video_count
      ? t(s.metric === "views" ? "partialViews" : "partialLikes", { measured: s.measured })
      : t("source");
  return (
    <p className={cn("text-xs text-pretty text-muted-foreground", className)}>
      {[what, fresh].filter(Boolean).join(" · ")}
    </p>
  );
}

/** Computers (Figma "Video stats"): four numbers in the left column. */
export function StatsCard({ stats: s }: { stats: PortfolioStats }) {
  const t = useTranslations("portfolio.stats");
  const count = useCount();
  const cells = [
    [count(s.total), t(`${s.metric}.total`)],
    [count(s.average), t(`${s.metric}.average`)],
    [String(s.video_count), t("videos", { count: s.video_count })],
    [count(s.best), t(`${s.metric}.best`)],
  ];
  return (
    <div>
      <div className="rounded-[20px] bg-muted px-5 py-4 shorter:py-3">
        <h2 className="flex items-center gap-1.5 text-[13px] font-medium tracking-normal text-muted-foreground shortest:sr-only">
          <HugeiconsIcon icon={Video01Icon} strokeWidth={2} className="size-4" />
          {t("title")}
        </h2>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 shorter:mt-1.5 shorter:gap-y-1.5 shortest:mt-0">
          {cells.map(([value, label]) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-[13px] text-muted-foreground">{label}</dt>
              <dd className="text-[1.375rem] leading-tight font-semibold tracking-[-0.03em] tabular-nums">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <Source stats={s} className="mt-2" />
    </div>
  );
}

/** How many of the latest videos the bars show. */
const BARS = 12;

/**
 * Phones (founders asked for a different, more modern take): the creator's best video is the picture, and
 * the numbers sit around it. The bars are the latest videos in order, so a brand sees at a glance whether
 * the total comes from one lucky video or from all of them. Zero-based and linear.
 */
export function StatsBento({
  stats: s,
  videos,
  onOpen,
}: {
  stats: PortfolioStats;
  videos: PortfolioVideo[];
  onOpen: (id: string) => void;
}) {
  const t = useTranslations("portfolio.stats");
  const count = useCount();
  const measured = videos.filter((v) => !v.foreign && v[s.metric] != null);
  const best = measured.reduce<PortfolioVideo | null>(
    (a, b) => (!a || b[s.metric]! > a[s.metric]! ? b : a),
    null,
  );
  const latest = [...measured]
    .sort((a, b) => (a.posted_at ?? a.added_at).localeCompare(b.posted_at ?? b.added_at))
    .slice(-BARS);
  const top = Math.max(1, ...latest.map((v) => v[s.metric]!));
  const tile = "rounded-[22px] bg-muted";
  const small = "text-[1.375rem] leading-none font-semibold tracking-[-0.03em] tabular-nums";

  return (
    <section aria-labelledby="stats-title">
      <h2 id="stats-title" className="text-xl font-semibold">
        {t("title")}
      </h2>
      {/* Tablets: a phone-sized block, so the picture doesn't take the whole screen. */}
      <div className="mt-3 grid max-w-md grid-cols-2 gap-2">
        {best && (
          <button
            type="button"
            onClick={() => onOpen(best.id)}
            aria-label={`${t("openBest")}: ${count(s.best)}`}
            className="relative row-span-2 aspect-[3/4] min-h-full w-full overflow-hidden rounded-[22px] bg-foreground text-left text-white outline-none [transition:scale_160ms_var(--ease-out)] focus-visible:ring-4 focus-visible:ring-ring/40 active:scale-[0.98]"
          >
            {best.cover_url && (
              // eslint-disable-next-line @next/next/no-img-element -- our own storage URL
              <img src={best.cover_url} alt="" className="absolute inset-0 size-full object-cover" />
            )}
            <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/70 to-transparent px-4 pt-16 pb-4">
              <span className="block text-[2rem] leading-none font-semibold tracking-[-0.04em] tabular-nums">
                {count(s.best)}
              </span>
              <span className="mt-1 block text-[13px] text-white/90">{t(`${s.metric}.best`)}</span>
            </span>
          </button>
        )}
        <div className={cn(tile, "flex flex-col p-4", !best && "col-span-2")}>
          <span className="text-[2.125rem] leading-none font-semibold tracking-[-0.045em] tabular-nums">
            {count(s.total)}
          </span>
          <span className="mt-1 text-[13px] text-muted-foreground">{t(`${s.metric}.total`)}</span>
          {latest.length >= 4 && (
            <div className="mt-auto pt-3">
              <div aria-hidden className="flex h-9 items-end gap-[3px]">
                {latest.map((v) => (
                  <span
                    key={v.id}
                    style={{ height: `${(v[s.metric]! / top) * 100}%` }}
                    className={cn(
                      "min-h-0.5 max-w-2.5 flex-1 rounded-t-[3px]",
                      v.id === best?.id ? "bg-foreground" : "bg-foreground/20",
                    )}
                  />
                ))}
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">{t("recent", { count: latest.length })}</p>
            </div>
          )}
        </div>
        <dl className={cn("grid grid-cols-2 gap-2", !best && "col-span-2")}>
          <div className={cn(tile, "flex flex-col-reverse justify-end gap-1 p-3")}>
            <dt className="text-xs text-muted-foreground">{t(`${s.metric}.average`)}</dt>
            <dd className={small}>{count(s.average)}</dd>
          </div>
          <div className={cn(tile, "flex flex-col-reverse justify-end gap-1 p-3")}>
            <dt className="text-xs text-muted-foreground">{t("videos", { count: s.video_count })}</dt>
            <dd className={small}>{s.video_count}</dd>
          </div>
        </dl>
      </div>
      <Source stats={s} className="mt-2.5" />
    </section>
  );
}
