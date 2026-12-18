"use client";

import { HeartIcon as HeartBoldIcon } from "@solar-icons/react/bold/heart";
import { DislikeIcon } from "@solar-icons/react/linear/dislike";
import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { HeartIcon } from "@solar-icons/react/linear/heart";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Avatar } from "@/components/dashboard/avatar";
import { formatDate, formatMoney, formatNumber, formatPercent } from "@/components/dashboard/format";
import { useT } from "@/components/dashboard/i18n";
import { StatusPill } from "@/components/dashboard/status-pill";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { ApplicationResult } from "@/schemas";
import type { BrandApplication } from "../../hooks";
import { type applicantNumbers, BRAND_STATUS_TONE } from "./application-lib";

export type ApplicantRow = BrandApplication & ReturnType<typeof applicantNumbers>;

/** Categories shown on a row; the rest fold into "+N" (all of them are in the sheet). */
const CHIP_LIMIT = 4;

/**
 * The inbox on desktop (founders, 2026-12-18): one tall row per applicant instead of a table, so a
 * creator can be judged without opening them. Who they are, their numbers, what they wrote, their
 * directions and the listing they applied to; on the right the three decisions: not a fit, shortlist
 * (the heart) and accept. The row itself opens the applicant's sheet. Nothing animates: a work list.
 */
export function ApplicantList({
  rows,
  loading,
  selectedId,
  busy,
  onOpen,
  onShortlist,
  onResult,
}: {
  rows: ApplicantRow[] | undefined;
  loading: boolean;
  selectedId: string | undefined;
  /** A status change is being saved: the row buttons wait. */
  busy: boolean;
  onOpen: (a: ApplicantRow) => void;
  /** The heart: `on` adds to the shortlist, off puts the application back to new. */
  onShortlist: (a: ApplicantRow, on: boolean) => void;
  /** Accepting and declining tell the creator, so the page asks first. */
  onResult: (a: ApplicantRow, result: ApplicationResult) => void;
}) {
  const { t, lang } = useT();
  const tm = useTranslations("campaign.mine");
  const tt = useTranslations("taxonomy");
  const label = (group: "categories" | "cities", v: string) =>
    tt.has(`${group}.${v}` as never) ? tt(`${group}.${v}` as never) : v;

  if (loading || !rows)
    return (
      <ul aria-hidden="true" className="m-0 flex list-none flex-col p-0">
        {Array.from({ length: 4 }, (_, i) => (
          <li key={i} className="flex gap-4 border-t border-border/70 px-6 py-5 first:border-t-0">
            <Skeleton className="size-12 shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-3">
              <Skeleton className="h-4 w-48 rounded-full" />
              <Skeleton className="h-3.5 w-72 rounded-full" />
              <Skeleton className="h-3.5 w-full max-w-[520px] rounded-full" />
            </div>
          </li>
        ))}
      </ul>
    );
  if (rows.length === 0)
    return <p className="m-0 px-6 py-5 text-muted-foreground">{t("common.noResults")}</p>;

  return (
    <ul aria-label={t("nav.applications")} className="m-0 flex list-none flex-col p-0">
      {rows.map((a) => {
        const c = a.creator;
        const saved = a.brand_status === "shortlisted" || a.brand_status === "contacted";
        const decided = a.brand_status === "accepted" || a.brand_status === "declined";
        const categories = (c?.categories ?? []).map((v) => label("categories", v));
        // One extra chip is not worth a "+1": show it instead.
        const folded = categories.length > CHIP_LIMIT + 1;
        const chips = folded ? categories.slice(0, CHIP_LIMIT) : categories;
        const stats: { key: string; value: ReactNode; label: string }[] = [
          { key: "followers", value: formatNumber(a.followers), label: t("applications.col.followers") },
          { key: "views", value: formatNumber(a.avg_views), label: t("applications.col.avgViews") },
          ...(a.engagement !== null
            ? [{ key: "er", value: formatPercent(a.engagement, 1), label: t("applications.engagement") }]
            : []),
          ...(a.bid_amount !== null
            ? [{ key: "bid", value: formatMoney(a.bid_amount), label: t("applications.col.bid") }]
            : []),
        ];
        const who = [a.handle ? `@${a.handle}` : null, c?.city ? label("cities", c.city) : null].filter(
          Boolean,
        );
        return (
          <li key={a.id} className="border-t border-border/70 first:border-t-0">
            <article
              role="button"
              tabIndex={0}
              aria-pressed={selectedId === a.id}
              onClick={() => onOpen(a)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpen(a);
                }
              }}
              className={cn(
                "flex cursor-pointer gap-4 px-6 py-5 transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-[color-mix(in_oklch,var(--card),var(--muted)_60%)]",
                selectedId === a.id && "bg-muted",
              )}
            >
              <span className="relative size-12 shrink-0">
                <Avatar name={c?.display_name || "?"} src={c?.avatar_url} size={48} />
                {!a.brand_seen_at && (
                  <span
                    role="img"
                    aria-label={t("applications.unseen")}
                    className="absolute -top-0.5 -left-0.5 size-3 rounded-full bg-destructive ring-2 ring-card"
                  />
                )}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <h3 className="m-0 truncate text-[15px] leading-6 font-semibold">
                        {c?.display_name || "–"}
                      </h3>
                      <StatusPill size="sm" tone={BRAND_STATUS_TONE[a.brand_status]} className="shrink-0">
                        {t(`applications.status.${a.brand_status}`)}
                      </StatusPill>
                    </div>
                    {who.length > 0 && (
                      <span className="truncate text-[13px] text-muted-foreground">{who.join(" · ")}</span>
                    )}
                  </div>
                  {!decided && (
                    // The buttons act on their own: a click or a key on them never opens the row.
                    <div
                      className="flex shrink-0 items-center gap-2"
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                    >
                      <Button
                        variant="outline"
                        size="icon"
                        aria-label={t("applications.action.decline")}
                        title={t("applications.action.decline")}
                        disabled={busy}
                        onClick={() => onResult(a, "declined")}
                      >
                        <DislikeIcon aria-hidden="true" className="size-[18px]" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        aria-pressed={saved}
                        aria-label={t("applications.action.shortlist")}
                        title={t(saved ? "applications.action.backToNew" : "applications.action.shortlist")}
                        disabled={busy}
                        onClick={() => onShortlist(a, !saved)}
                      >
                        {saved ? (
                          <HeartBoldIcon aria-hidden="true" className="size-[18px]" />
                        ) : (
                          <HeartIcon aria-hidden="true" className="size-[18px]" />
                        )}
                      </Button>
                      <Button
                        variant="outline"
                        size="dash"
                        disabled={busy}
                        onClick={() => onResult(a, "accepted")}
                      >
                        {t("applications.action.accept")}
                      </Button>
                    </div>
                  )}
                </div>
                <ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-1 p-0">
                  {stats.map((s) => (
                    <li key={s.key} className="flex items-baseline gap-1.5">
                      <span className="font-semibold tabular-nums">{s.value}</span>
                      <span className="text-[13px] text-muted-foreground">{s.label}</span>
                    </li>
                  ))}
                </ul>
                {a.message?.trim() && (
                  <p className="m-0 line-clamp-2 max-w-[80ch] leading-relaxed [overflow-wrap:anywhere]">
                    {a.message}
                  </p>
                )}
                {chips.length > 0 && (
                  <ul
                    aria-label={t("applications.categories")}
                    className="m-0 flex list-none flex-wrap gap-1.5 p-0"
                  >
                    {chips.map((v) => (
                      <li
                        key={v}
                        className="inline-flex h-6 items-center rounded-full bg-secondary px-2.5 text-xs font-medium whitespace-nowrap text-secondary-foreground"
                      >
                        {v}
                      </li>
                    ))}
                    {folded && (
                      <li className="inline-flex h-6 items-center px-1 text-xs font-medium text-muted-foreground tabular-nums">
                        +{categories.length - chips.length}
                      </li>
                    )}
                  </ul>
                )}
                <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-muted-foreground">
                  <DocumentTextIcon aria-hidden="true" className="size-4 shrink-0" />
                  <span className="truncate">{a.campaign.title ?? tm("untitled")}</span>
                  <span className="shrink-0 whitespace-nowrap tabular-nums">
                    · {formatDate(a.created_at, lang)}
                  </span>
                </span>
              </div>
            </article>
          </li>
        );
      })}
    </ul>
  );
}
