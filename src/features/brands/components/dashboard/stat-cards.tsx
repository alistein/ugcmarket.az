"use client";

import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { EyeIcon } from "@solar-icons/react/linear/eye";
import { InboxLineIcon } from "@solar-icons/react/linear/inbox-line";
import { UsersGroupRoundedIcon } from "@solar-icons/react/linear/users-group-rounded";
import { type ReactNode, useState } from "react";
import { Card } from "@/components/dashboard/card";
import { DotSparkline } from "@/components/dashboard/charts";
import { useT } from "@/components/dashboard/i18n";
import { CountUp } from "@/components/dashboard/count-up";
import { IconTile, StatCard, type Tint } from "@/components/dashboard/stat-card";
import { Skeleton } from "@/components/ui/skeleton";
import type { BrandOverview } from "@/features/applications/hooks";
import { Link } from "@/i18n/navigation";
import { useIsPhone } from "@/lib/use-is-phone";
import { cn } from "@/lib/utils";

/** Phone stat card: tighter padding so label and number fit half the width. */
const PHONE_CARD = "w-full justify-between max-md:gap-2.5 max-md:p-4";
/**
 * Cards in a row are equally tall because grid and flex stretch them. No `h-full` here, and the grid below
 * is `content-start`: on a brand's iPhone (2026-12-23) Safari laid the grid out too tall, the rows stretched
 * with it, and 328px cards covered the block under them. Now the rows never grow past their content.
 */
const CARD_LINK =
  "flex min-w-0 press rounded-[22px] outline-none focus-visible:ring-2 focus-visible:ring-ring [&>article]:transition-colors [&>article]:duration-150 [@media(hover:hover)_and_(pointer:fine)]:hover:[&>article]:bg-[color-mix(in_oklch,var(--card),var(--muted)_60%)]";
/** Compact card (Əsas): label on top, the number and a small icon tile under it. No sparkline. */
const COMPACT_CARD = "w-full gap-1.5 px-4 py-3.5 max-md:px-3.5 max-md:py-3";
/**
 * Four numbers (Əsas, Elanlar); each card opens the screen behind it. Every time the page opens they count up.
 * `compact` (Əsas): short cards in one row, so "Son elanlar" starts right under them.
 */
export function StatCards({
  stats,
  compact = false,
  className,
}: {
  stats: BrandOverview["stats"] | undefined;
  compact?: boolean;
  /** The grid's columns and how it sits on the page: 4 in a row on both Əsas and Elanlar. */
  className?: string;
}) {
  const { t } = useT();
  const [cold] = useState(() => !stats);
  // Phones: a 2 × 2 grid of icon, label and number; the sparkline is dropped.
  const phone = useIsPhone();
  const cards: {
    key: string;
    label: string;
    tint: Tint;
    icon: ReactNode;
    href: string;
    value: number;
    series?: number[];
  }[] = stats
    ? [
        {
          key: "open",
          label: t("home.stat.open"),
          tint: "mint",
          icon: <DocumentTextIcon />,
          href: "/brand/campaigns?status=published",
          value: stats.open_listings.total,
          series: stats.open_listings.series,
        },
        {
          key: "applications",
          label: t("nav.applications"),
          tint: "rose",
          icon: <UsersGroupRoundedIcon />,
          href: "/brand/applications",
          value: stats.applications.total,
          series: stats.applications.series,
        },
        {
          key: "new",
          label: t("home.stat.new"),
          tint: "sun",
          icon: <InboxLineIcon />,
          href: "/brand/applications?status=new",
          value: stats.new_applications.total,
          series: stats.new_applications.series,
        },
        {
          key: "views",
          label: t("home.stat.views"),
          tint: "sky",
          icon: <EyeIcon />,
          href: "/brand/campaigns",
          value: stats.views.total,
          series: stats.views.series,
        },
      ]
    : [];
  return (
    <section
      aria-label={t("home.stats")}
      className={cn(
        "grid min-w-0 content-start gap-5 max-md:grid-cols-2 max-md:gap-3",
        compact && "gap-3",
        className,
        cold && stats && "content-in",
      )}
    >
      {stats
        ? cards.map((c) => (
            <Link key={c.key} href={c.href} className={CARD_LINK}>
              {compact ? (
                <Card as="article" padding="none" className={COMPACT_CARD}>
                  <span className="truncate text-[13px] font-medium text-muted-foreground">{c.label}</span>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[22px] leading-7 font-semibold tracking-[-0.02em] tabular-nums">
                      <CountUp value={c.value} />
                    </span>
                    <IconTile tint={c.tint} className="size-7 rounded-[9px] [&_svg]:size-4">
                      {c.icon}
                    </IconTile>
                  </div>
                </Card>
              ) : (
                <StatCard
                  icon={c.icon}
                  tint={c.tint}
                  label={c.label}
                  value={c.value}
                  countUp
                  className={PHONE_CARD}
                  chart={
                    phone || !c.series ? undefined : (
                      <DotSparkline fill data={c.series} color={`var(--${c.tint}-ink)`} />
                    )
                  }
                />
              )}
            </Link>
          ))
        : Array.from({ length: 4 }, (_, i) =>
            compact ? (
              <Card key={i} as="article" padding="none" aria-hidden="true" className={COMPACT_CARD}>
                <Skeleton className="my-[3px] h-3.5 w-20 rounded-full" />
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-6 w-10 rounded-full" />
                  <Skeleton className="size-7 rounded-[9px]" />
                </div>
              </Card>
            ) : (
              <Card
                key={i}
                as="article"
                padding="none"
                aria-hidden="true"
                className={cn("gap-3.5 px-[22px] py-5", PHONE_CARD)}
              >
                <div className="flex items-center gap-2.5">
                  <Skeleton className="size-8 rounded-[10px]" />
                  <Skeleton className="h-3.5 w-24 rounded-full" />
                </div>
                <Skeleton className="h-8 w-16 rounded-full" />
              </Card>
            ),
          )}
    </section>
  );
}
