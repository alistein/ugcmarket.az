"use client";

import { AddCircleIcon } from "@solar-icons/react/linear/add-circle";
import { AltArrowRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { ClockCircleIcon } from "@solar-icons/react/linear/clock-circle";
import { CloseCircleIcon } from "@solar-icons/react/linear/close-circle";
import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { EyeIcon } from "@solar-icons/react/linear/eye";
import { HourglassIcon } from "@solar-icons/react/linear/hourglass";
import { InboxLineIcon } from "@solar-icons/react/linear/inbox-line";
import { PenNewSquareIcon } from "@solar-icons/react/linear/pen-new-square";
import { ShopIcon } from "@solar-icons/react/linear/shop";
import { SleepingIcon } from "@solar-icons/react/linear/sleeping";
import { UsersGroupRoundedIcon } from "@solar-icons/react/linear/users-group-rounded";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { type ReactNode, useMemo, useState } from "react";
import { Avatar } from "@/components/dashboard/avatar";
import { Card } from "@/components/dashboard/card";
import { DotBars, DotSparkline } from "@/components/dashboard/charts";
import { CountUp } from "@/components/dashboard/count-up";
import { type ColumnDef, DataTable } from "@/components/dashboard/data-table";
import { formatAge, formatDate, formatMoney, formatNumber } from "@/components/dashboard/format";
import { useT } from "@/components/dashboard/i18n";
import { PageHeader } from "@/components/dashboard/page-header";
import { PhoneActionBar } from "@/components/dashboard/phone-action-bar";
import { SegmentedControl } from "@/components/dashboard/segmented-control";
import { IconTile, StatCard, type Tint } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { applicantNumbers } from "@/features/applications/components/dashboard/application-lib";
import {
  type BrandApplication,
  type BrandOverview,
  useBrandApplications,
  useBrandOverview,
} from "@/features/applications/hooks";
import { daysLeft } from "@/features/campaigns/components/listing-card";
import { Link, useRouter } from "@/i18n/navigation";
import { useIsPhone } from "@/lib/use-is-phone";
import { useUrlState } from "@/lib/use-url-state";
import { cn } from "@/lib/utils";
import { BRAND_PERIODS, BrandPeriod } from "@/schemas";

/** Phone stat card: tighter padding so label and number fit half the width. */
const PHONE_CARD = "max-md:gap-2.5 max-md:p-4";
const CARD_LINK =
  "block press rounded-[22px] outline-none focus-visible:ring-2 focus-visible:ring-ring [&>article]:transition-colors [&>article]:duration-150 [@media(hover:hover)_and_(pointer:fine)]:hover:[&>article]:bg-[color-mix(in_oklch,var(--card),var(--muted)_60%)]";
const ALL_LINK =
  "inline-flex h-9 press items-center gap-0.5 font-medium text-muted-foreground hover:text-foreground max-md:-mr-1 max-md:h-11";
const RECENT = 8;
/** ?period=7d|30d|90d; no key = all time. */
const SEARCH = z.object({ period: BrandPeriod.optional().catch(undefined) });

/**
 * Əsas: what happened and what needs the brand, in one screen. `ready` is false while the brand itself
 * still loads: the page then shows its skeletons and asks for nothing.
 */
export function HomePage({ ready = true }: { ready?: boolean }) {
  const { t } = useT();
  const phone = useIsPhone();
  const [search, setSearch] = useUrlState(SEARCH);
  const period = search.period ?? "all";
  const overview = useBrandOverview(period, ready);
  const inbox = useBrandApplications(ready);
  const recent = useMemo(
    () =>
      inbox.data
        ? [...inbox.data].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, RECENT)
        : undefined,
    [inbox.data],
  );
  const create = (
    <Button size="dash" nativeButton={false} render={<Link href="/brand/campaigns/new" />}>
      {t("listings.new")}
    </Button>
  );
  return (
    <>
      <PageHeader title={t("nav.home")}>
        <SegmentedControl
          label={t("home.period")}
          value={period}
          onChange={(p) => setSearch({ period: p === "all" ? undefined : p })}
          segments={BRAND_PERIODS.map((p) => ({ value: p, label: t(`home.periods.${p}`) }))}
          // Phones: full width on its own row, the periods sharing it.
          className="rounded-full max-md:w-full max-md:flex-nowrap max-md:[&>button]:flex-1"
        />
        {!phone && create}
      </PageHeader>
      {(overview.isError || inbox.isError) && (
        <p role="alert" className="m-0 text-destructive">
          {t("common.loadFailed")}
        </p>
      )}
      <StatCards stats={overview.data?.stats} />
      <AttentionCard attention={overview.data?.attention} />
      <RecentCard rows={recent} loading={!recent && !inbox.isError} />
      <OpenListingsCard listings={overview.data?.open_listings} />
      {phone && <PhoneActionBar>{create}</PhoneActionBar>}
    </>
  );
}

/** Four numbers; each card opens the screen behind it. Every time the page opens they count up. */
function StatCards({ stats }: { stats: BrandOverview["stats"] | undefined }) {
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
        "grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-5 max-md:grid-cols-2 max-md:gap-3",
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

type AttentionRow = {
  key: string;
  icon: ReactNode;
  tint: Tint;
  count?: number;
  text: string;
  action: string;
  href: string;
};

/** "Diqqət tələb edir": one link row per thing that waits for the brand. Hidden when nothing does. */
function AttentionCard({ attention: a }: { attention: BrandOverview["attention"] | undefined }) {
  const { t } = useT();
  if (!a) return null;
  const listings = (status: string) => `/brand/campaigns?status=${status}`;
  const rows: AttentionRow[] = a.first_listing
    ? [
        {
          key: "first",
          icon: <AddCircleIcon />,
          tint: "brand",
          text: t("home.attention.first"),
          action: t("home.attention.create"),
          href: "/brand/campaigns/new",
        },
      ]
    : [
        {
          key: "ending",
          icon: <ClockCircleIcon />,
          tint: "rose" as const,
          count: a.ending_soon,
          text: t("home.attention.ending", { n: a.ending_soon }),
          action: t("home.attention.view"),
          href: `${listings("published")}&sort=deadline&dir=asc`,
        },
        {
          key: "rejected",
          icon: <CloseCircleIcon />,
          tint: "rose" as const,
          count: a.rejected,
          text: t("home.attention.rejected", { n: a.rejected }),
          action: t("home.attention.fix"),
          href: listings("rejected"),
        },
        {
          key: "review",
          icon: <HourglassIcon />,
          tint: "sun" as const,
          count: a.in_review,
          text: t("home.attention.review", { n: a.in_review }),
          action: t("home.attention.view"),
          href: listings("pending_review"),
        },
        {
          key: "quiet",
          icon: <SleepingIcon />,
          tint: "grey" as const,
          count: a.no_applications,
          text: t("home.attention.quiet", { n: a.no_applications }),
          action: t("home.attention.view"),
          href: `${listings("published")}&sort=applications&dir=asc`,
        },
        {
          key: "drafts",
          icon: <PenNewSquareIcon />,
          tint: "sky" as const,
          count: a.drafts,
          text: t("home.attention.drafts", { n: a.drafts }),
          action: t("home.attention.finish"),
          href: listings("draft"),
        },
      ].filter((r) => r.count > 0);
  if (a.brand)
    rows.push({
      key: "brand",
      icon: <ShopIcon />,
      tint: a.brand === "rejected" ? "rose" : "sun",
      text: t(a.brand === "rejected" ? "home.attention.brandRejected" : "home.attention.brandReview"),
      action: t(a.brand === "rejected" ? "home.attention.fix" : "home.attention.view"),
      href: "/brand/profile",
    });
  if (rows.length === 0) return null;
  return (
    <Card
      padding="none"
      title={t("home.attention.title")}
      titleId="home-attention"
      className="gap-1 px-6 pt-5 pb-2.5 max-md:px-4 max-md:pt-4 max-md:pb-1.5"
    >
      <div className="flex flex-col">
        {rows.map((r) => (
          <Link
            key={r.key}
            href={r.href}
            className="-mx-3 flex min-h-[52px] items-center gap-3 rounded-xl px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted"
          >
            <IconTile tint={r.tint}>{r.icon}</IconTile>
            <span className="min-w-0 flex-1 leading-snug">
              {r.count !== undefined && <span className="font-semibold tabular-nums">{r.count} </span>}
              {r.text}
            </span>
            <span className="inline-flex shrink-0 items-center gap-0.5 font-medium text-muted-foreground max-md:[&>span]:sr-only">
              <span>{r.action}</span>
              <AltArrowRightIcon aria-hidden="true" className="size-4" />
            </span>
          </Link>
        ))}
      </div>
    </Card>
  );
}

/** "Son müraciətlər": the eight newest; a row opens the applicant in the inbox. */
function RecentCard({ rows, loading }: { rows: BrandApplication[] | undefined; loading: boolean }) {
  const { t, lang } = useT();
  const tm = useTranslations("campaign.mine");
  const router = useRouter();
  const columns = useMemo<ColumnDef<BrandApplication>[]>(
    () => [
      {
        id: "creator",
        header: t("applications.col.creator"),
        cell: ({ row: { original: a } }) => (
          <span className="flex min-w-0 items-center gap-2.5">
            <Avatar name={a.creator?.display_name || "?"} src={a.creator?.avatar_url} />
            <span className={cn("min-w-0 truncate", a.brand_seen_at ? "font-medium" : "font-semibold")}>
              {a.creator?.display_name || "–"}
            </span>
            {!a.brand_seen_at && (
              <span
                role="img"
                aria-label={t("applications.unseen")}
                className="size-1.5 shrink-0 rounded-full bg-destructive"
              />
            )}
          </span>
        ),
        meta: { width: "minmax(200px, 1.2fr)" },
      },
      {
        id: "listing",
        header: t("applications.col.listing"),
        cell: ({ row }) => row.original.campaign.title ?? tm("untitled"),
        meta: { width: "minmax(160px, 1fr)", className: "text-muted-foreground" },
      },
      {
        id: "followers",
        header: t("applications.col.followers"),
        cell: ({ row }) => formatNumber(applicantNumbers(row.original).followers),
        meta: { width: "104px", className: "tabular-nums" },
      },
      {
        id: "bid",
        header: t("applications.col.bid"),
        cell: ({ row }) => (row.original.bid_amount === null ? "–" : formatMoney(row.original.bid_amount)),
        meta: { width: "96px", className: "tabular-nums" },
      },
      {
        id: "age",
        header: t("applications.col.date"),
        cell: ({ row }) => formatAge(row.original.created_at, lang),
        meta: { width: "88px", className: "tabular-nums text-muted-foreground" },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, lang],
  );
  if (rows?.length === 0) return null;
  return (
    <Card
      padding="none"
      title={t("home.recent")}
      titleId="home-recent"
      className="px-6 pt-5 pb-3.5 max-md:px-4 max-md:pt-4 max-md:pb-2"
      actions={
        <Link href="/brand/applications" className={ALL_LINK}>
          {t("common.all")}
          <AltArrowRightIcon aria-hidden="true" className="size-4" />
        </Link>
      }
    >
      <DataTable
        label={t("home.recent")}
        columns={columns}
        data={rows}
        loading={loading}
        skeletonRows={5}
        getRowId={(a) => a.id}
        onRowClick={(a) => router.push(`/brand/applications?open=${a.id}`)}
        mobileRow={(a) => ({
          avatar: <Avatar name={a.creator?.display_name || "?"} src={a.creator?.avatar_url} size={40} />,
          title: (
            <span className={cn(!a.brand_seen_at && "font-semibold")}>{a.creator?.display_name || "–"}</span>
          ),
          subtitle: a.campaign.title ?? tm("untitled"),
          meta: formatAge(a.created_at, lang),
        })}
      />
    </Card>
  );
}

const ROW_GRID =
  "grid grid-cols-[minmax(150px,280px)_minmax(0,1fr)_minmax(64px,auto)_minmax(72px,auto)] items-center gap-4 max-md:grid-cols-[minmax(0,1fr)_auto_auto] max-md:gap-x-3 max-md:gap-y-2";
const BAR = "max-md:order-last max-md:col-span-3";

/** "Açıq elanlar": each live listing's applications against the creators it needs, and the days left. */
function OpenListingsCard({ listings }: { listings: BrandOverview["open_listings"] | undefined }) {
  const { t, lang } = useT();
  const tm = useTranslations("campaign.mine");
  const [cold] = useState(() => !listings);
  if (!listings || listings.length === 0) return null;
  return (
    <Card title={t("home.open")} titleId="home-open" className="gap-[18px]">
      <div className={cn("flex flex-col gap-4 max-md:gap-5", cold && "content-in")}>
        {listings.map((c) => {
          const left = c.deadline ? daysLeft(c.deadline) : null;
          return (
            <Link
              key={c.id}
              href={`/brand/campaigns?open=${c.id}`}
              className={cn(ROW_GRID, "rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring")}
            >
              <span className="truncate font-medium hover:underline">{c.title ?? tm("untitled")}</span>
              <DotBars fill value={c.applications} max={c.creators_needed} className={BAR} />
              <span className="text-right whitespace-nowrap tabular-nums">
                <CountUp value={c.applications} className="font-semibold" />
                <span className="text-muted-foreground"> / {formatNumber(c.creators_needed)}</span>
              </span>
              <span
                title={c.deadline ? formatDate(c.deadline, lang) : undefined}
                className={cn(
                  "text-right whitespace-nowrap tabular-nums",
                  left !== null && left <= 3 ? "font-medium text-destructive" : "text-muted-foreground",
                )}
              >
                {left === null
                  ? "–"
                  : left < 0
                    ? t("listings.ended")
                    : left === 0
                      ? t("listings.lastDay")
                      : t("listings.daysLeft", { n: left })}
              </span>
            </Link>
          );
        })}
      </div>
    </Card>
  );
}
