"use client";

import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { EyeIcon } from "@solar-icons/react/linear/eye";
import { InboxLineIcon } from "@solar-icons/react/linear/inbox-line";
import { UsersGroupRoundedIcon } from "@solar-icons/react/linear/users-group-rounded";
import { type ReactNode, useState } from "react";
import { Card } from "@/components/dashboard/card";
import { DotSparkline } from "@/components/dashboard/charts";
import { useT } from "@/components/dashboard/i18n";
import { StatCard, type Tint } from "@/components/dashboard/stat-card";
import { Skeleton } from "@/components/ui/skeleton";
import type { BrandOverview } from "@/features/applications/hooks";
import { Link } from "@/i18n/navigation";
import { useIsPhone } from "@/lib/use-is-phone";
import { cn } from "@/lib/utils";

/** Phone stat card: tighter padding so label and number fit half the width. */
const PHONE_CARD = "h-full justify-between max-md:gap-2.5 max-md:p-4";
const CARD_LINK =
  "block h-full press rounded-[22px] outline-none focus-visible:ring-2 focus-visible:ring-ring [&>article]:transition-colors [&>article]:duration-150 [@media(hover:hover)_and_(pointer:fine)]:hover:[&>article]:bg-[color-mix(in_oklch,var(--card),var(--muted)_60%)]";
/** Four numbers (Əsas, Elanlar); each card opens the screen behind it. Every time the page opens they count up. */
export function StatCards({
  stats,
  className,
}: {
  stats: BrandOverview["stats"] | undefined;
  /** The grid's columns and how it sits in its row: Əsas puts them 2 × 2 beside the guide, Elanlar 4 in a row. */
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
        "grid min-w-0 gap-5 max-md:grid-cols-2 max-md:gap-3",
        className,
        cold && stats && "content-in",
      )}
    >
      {stats
        ? cards.map((c) => (
            <Link key={c.key} href={c.href} className={CARD_LINK}>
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
            </Link>
          ))
        : Array.from({ length: 4 }, (_, i) => (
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
          ))}
    </section>
  );
}
