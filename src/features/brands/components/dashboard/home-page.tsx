"use client";

import { AltArrowRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { BellIcon } from "@solar-icons/react/linear/bell";
import { ClockCircleIcon } from "@solar-icons/react/linear/clock-circle";
import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { EyeIcon } from "@solar-icons/react/linear/eye";
import { InboxLineIcon } from "@solar-icons/react/linear/inbox-line";
import { MaximizeSquareMinimalisticIcon } from "@solar-icons/react/linear/maximize-square-minimalistic";
import { UserCheckRoundedIcon } from "@solar-icons/react/linear/user-check-rounded";
import { UsersGroupRoundedIcon } from "@solar-icons/react/linear/users-group-rounded";
import { VideoFramePlayVerticalIcon } from "@solar-icons/react/linear/video-frame-play-vertical";
import { useTranslations } from "next-intl";
import { type ComponentType, type ReactNode, useMemo, useState } from "react";
import { z } from "zod";
import { Avatar } from "@/components/dashboard/avatar";
import { Card } from "@/components/dashboard/card";
import { DotSparkline } from "@/components/dashboard/charts";
import { type ColumnDef, DataTable } from "@/components/dashboard/data-table";
import { formatAge, formatDate, formatDateTime, hoursSince } from "@/components/dashboard/format";
import { useT } from "@/components/dashboard/i18n";
import { PageHeader } from "@/components/dashboard/page-header";
import { PhoneActionBar } from "@/components/dashboard/phone-action-bar";
import { SegmentedControl } from "@/components/dashboard/segmented-control";
import { StatCard, type Tint } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  type BrandApplication,
  type BrandOverview,
  useBrandApplications,
  useBrandOverview,
} from "@/features/applications/hooks";
import { hrefFor, LOOK } from "@/features/brands/components/dashboard/notifications-page";
import { type FeedItem, useBrandFeed, useMarkFeedRead } from "@/features/brands/notification-hooks";
import { daysLeft } from "@/features/campaigns/components/listing-card";
import { useMyCampaigns } from "@/features/campaigns/hooks";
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
/** ?period=7d|30d|90d; no key = all time. */
const SEARCH = z.object({ period: BrandPeriod.optional().catch(undefined) });

/**
 * Əsas, laid out like the admin panel's İcmal: four numbers, the latest listings live next to what just
 * happened, and below them who is waiting for the brand (new applicants and videos to confirm).
 * `ready` is false while the brand itself still loads: the page then shows its skeletons.
 */
export function HomePage({ ready = true }: { ready?: boolean }) {
  const { t } = useT();
  const phone = useIsPhone();
  const [search, setSearch] = useUrlState(SEARCH);
  const period = search.period ?? "all";
  const overview = useBrandOverview(period, ready);
  const inbox = useBrandApplications(ready);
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
      <div className="flex flex-wrap items-stretch gap-5">
        <ListingsCard />
        <EventsCard ready={ready} />
      </div>
      <WaitingCard applications={inbox.data} loading={!inbox.data && !inbox.isError} />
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

const LISTINGS = 5;

/** One small fact under a listing title: muted icon and value, the meaning in the tooltip. */
function Fact({
  icon: Icon,
  label,
  danger,
  children,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      title={label}
      aria-label={label}
      className={cn("inline-flex items-center gap-1", danger && "font-medium text-destructive")}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      <span aria-hidden="true">{children}</span>
    </span>
  );
}

/**
 * "Son elanlar" (in place of the admin's targets): the newest live listings. Each row: the title with
 * days left, creators wanted and views under it; on the right who applied (the newest faces), how many
 * and how many are new. Creators needed is not a cap (anyone may apply, the brand picks that many), so
 * there is no progress bar. Polled every minute with the listings list.
 */
function ListingsCard() {
  const { t, lang } = useT();
  const tm = useTranslations("campaign.mine");
  const mine = useMyCampaigns(true, true);
  const [cold] = useState(() => !mine.data);
  const shown = useMemo(
    () =>
      mine.data
        ?.filter(
          (c) => c.status === "published" && !c.archived_at && (!c.deadline || daysLeft(c.deadline) >= 0),
        )
        .sort((a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? ""))
        .slice(0, LISTINGS),
    [mine.data],
  );
  return (
    <Card
      padding="none"
      title={t("home.latest")}
      titleId="home-latest"
      className="min-w-0 flex-[2_1_520px] gap-2 px-6 pt-5 pb-3 max-md:px-4 max-md:pt-4"
      actions={
        <Link href="/brand/campaigns?status=published" className={ALL_LINK}>
          {t("common.all")}
          <AltArrowRightIcon aria-hidden="true" className="size-4" />
        </Link>
      }
    >
      <ul className={cn("m-0 -mx-3 flex list-none flex-col p-0", cold && shown && "content-in")}>
        {!shown ? (
          Array.from({ length: 3 }, (_, i) => (
            <li key={i} aria-hidden="true" className="flex h-16 items-center gap-4 px-3">
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-3.5 w-56 max-w-full rounded-full" />
                <Skeleton className="h-3 w-40 rounded-full" />
              </div>
              <Skeleton className="h-6 w-24 rounded-full" />
            </li>
          ))
        ) : shown.length === 0 ? (
          <li className="px-3 py-2">
            <Link
              href="/brand/campaigns/new"
              className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground"
            >
              {t("home.attention.first")}
              <AltArrowRightIcon aria-hidden="true" className="size-4" />
            </Link>
          </li>
        ) : (
          shown.map((c) => {
            const left = c.deadline ? daysLeft(c.deadline) : null;
            const count = c.applications[0]?.count ?? 0;
            const faces = c.recent_applicants.flatMap((a) => (a.creator ? [a.creator] : []));
            return (
              <li key={c.id}>
                <Link
                  href={`/brand/campaigns?open=${c.id}`}
                  className="flex min-h-16 items-center gap-4 rounded-[12px] px-3 py-2.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate font-medium">{c.title ?? tm("untitled")}</span>
                    {/* Facts as icon + value; the full sentence is the tooltip and the accessible name. */}
                    <span className="flex items-center gap-3.5 text-[13px] text-muted-foreground tabular-nums">
                      <Fact
                        icon={ClockCircleIcon}
                        label={
                          left === null
                            ? t("home.listing.noDeadline")
                            : left === 0
                              ? t("listings.lastDay")
                              : `${t("home.listing.left", { n: left })}, ${formatDate(c.deadline, lang)}`
                        }
                        danger={left !== null && left <= 3}
                      >
                        {left === null
                          ? t("home.listing.noDeadline")
                          : left === 0
                            ? t("listings.lastDay")
                            : t("listings.daysLeft", { n: left })}
                      </Fact>
                      {!!c.creators_needed && (
                        <Fact
                          icon={UserCheckRoundedIcon}
                          label={t("home.listing.needed", { n: c.creators_needed })}
                        >
                          {c.creators_needed}
                        </Fact>
                      )}
                      <Fact icon={EyeIcon} label={t("home.listing.views", { n: c.views_14d })}>
                        {c.views_14d}
                      </Fact>
                    </span>
                  </span>
                  {count === 0 ? (
                    <span className="shrink-0 text-[13px] text-muted-foreground">
                      {t("home.listing.none")}
                    </span>
                  ) : (
                    <span className="flex shrink-0 items-center gap-2.5">
                      <span aria-hidden="true" className="flex max-sm:hidden">
                        {faces.map((f, i) => (
                          <Avatar
                            key={i}
                            name={f.display_name || "?"}
                            src={f.avatar_url}
                            size={24}
                            className={cn("ring-2 ring-card", i > 0 && "-ml-1.5")}
                          />
                        ))}
                      </span>
                      <span className="flex flex-col items-end leading-tight tabular-nums">
                        <span className="font-semibold">{t("home.listing.applications", { n: count })}</span>
                        {c.new_applications > 0 && (
                          <span className="text-xs font-medium text-destructive">
                            {t("home.listing.new", { n: c.new_applications })}
                          </span>
                        )}
                      </span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })
        )}
      </ul>
    </Card>
  );
}

const PHONE_EVENTS = 5;

/**
 * "Son hadisələr", the admin's live feed: condensed rows (who in bold, what in grey, when on the right),
 * newest first, polled every minute. Rows that arrive after the first load enter with `feed-in`. On
 * desktop the card takes its height from "Son elanlar" and clips the rest; the expand button opens
 * "Bildirişlər". Opening a row marks it read.
 */
function EventsCard({ ready }: { ready: boolean }) {
  const { t } = useT();
  const feed = useBrandFeed(ready);
  const markRead = useMarkFeedRead();
  const events = feed.data?.items;
  const [baseline, setBaseline] = useState<ReadonlySet<string> | null>(null);
  if (baseline === null && events) setBaseline(new Set(events.map((e) => e.id)));
  const [cold] = useState(() => !events);
  const phone = useIsPhone();
  const shown = phone ? events?.slice(0, PHONE_EVENTS) : events;

  return (
    <div className="relative min-h-[272px] min-w-0 flex-[1_1_300px] max-md:min-h-0">
      <Card
        padding="none"
        title={
          <span className="inline-flex items-center gap-2">
            <BellIcon aria-hidden="true" className="size-[18px] text-muted-foreground" />
            {t("nav.notifications")}
          </span>
        }
        titleId="home-events"
        className="absolute inset-0 overflow-hidden px-6 pt-5 pb-0 max-md:static max-md:px-4 max-md:pb-2"
        actions={
          <span className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-mint-ink">
              <span aria-hidden="true" className="size-1.5 live-dot rounded-full bg-current" />
              {t("home.live")}
            </span>
            <Link
              href="/brand/notifications"
              aria-label={t("nav.notifications")}
              title={t("nav.notifications")}
              className="-mr-2 inline-flex size-8 press items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground max-md:hidden"
            >
              <MaximizeSquareMinimalisticIcon className="size-[18px]" />
            </Link>
            <Link href="/brand/notifications" className={cn(ALL_LINK, "md:hidden")}>
              {t("common.all")}
              <AltArrowRightIcon aria-hidden="true" className="size-4" />
            </Link>
          </span>
        }
      >
        <ol
          aria-live="polite"
          aria-labelledby="home-events"
          className={cn("m-0 -mx-3 flex list-none flex-col p-0", cold && events && "content-in")}
        >
          {!shown ? (
            Array.from({ length: phone ? PHONE_EVENTS : 6 }, (_, i) => (
              <li key={i} aria-hidden="true" className="flex h-9 items-center gap-2.5 px-3 max-md:h-11">
                <Skeleton className="size-6 rounded-full" />
                <Skeleton className="h-3.5 flex-1 rounded-full" />
                <Skeleton className="h-3 w-10 rounded-full" />
              </li>
            ))
          ) : shown.length === 0 ? (
            <li className="px-3 text-muted-foreground">{t("notifications.empty")}</li>
          ) : (
            shown.map((e) => (
              <EventRow
                key={e.id}
                event={e}
                enter={!!baseline && !baseline.has(e.id)}
                onOpen={() => !e.read_at && markRead.mutate([e.id])}
              />
            ))
          )}
        </ol>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-10 rounded-b-[22px] bg-linear-to-t from-card to-transparent max-md:hidden"
        />
      </Card>
    </div>
  );
}

function EventRow({ event: e, enter, onOpen }: { event: FeedItem; enter: boolean; onOpen: () => void }) {
  const { t } = useT();
  const { icon: Icon, tone } = LOOK[e.kind];
  const name = e.data.name;
  return (
    <li className={cn(enter && "feed-in")}>
      <Link
        href={hrefFor(e)}
        onClick={onOpen}
        className="flex h-9 items-center gap-2.5 rounded-[10px] px-3 transition-colors hover:bg-muted max-md:h-11"
      >
        {/* What happened, by its icon (the same as on "Bildirişlər"). */}
        <span
          aria-hidden="true"
          className={cn("inline-flex size-6 shrink-0 items-center justify-center rounded-full", tone)}
        >
          <Icon className="size-3.5" />
        </span>
        <span className="min-w-0 flex-1 truncate text-muted-foreground">
          {t.rich(`notifications.kind.${e.kind}`, {
            name:
              name || t(e.kind === "team_joined" ? "notifications.someMember" : "notifications.someCreator"),
            title: e.data.title ?? "",
            b: (chunks: ReactNode) => <span className="font-medium text-foreground">{chunks}</span>,
          })}
        </span>
        {!e.read_at && (
          <span
            role="img"
            aria-label={t("notifications.unread")}
            className="size-1.5 shrink-0 rounded-full bg-destructive"
          />
        )}
        <time dateTime={e.created_at} className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {formatDateTime(e.created_at)}
        </time>
      </Link>
    </li>
  );
}

type WaitingRow = {
  key: string;
  type: "application" | "video";
  application: BrandApplication;
  /** Since when it waits: the application, or the video link. */
  since: string;
};
const WAITING = 8;
const WAITING_ICON = { application: InboxLineIcon, video: VideoFramePlayVerticalIcon };

/**
 * "Gözləyənlər": what waits for the brand, oldest first. Creators who applied and nobody has handled
 * yet (team status "new"), and creators who sent the link to their published video that nobody has
 * confirmed yet. The age turns red after 24 hours; a row opens the applicant in the inbox.
 */
function WaitingCard({
  applications,
  loading,
}: {
  applications: BrandApplication[] | undefined;
  loading: boolean;
}) {
  const { t, lang } = useT();
  const tm = useTranslations("campaign.mine");
  const router = useRouter();
  const rows = useMemo<WaitingRow[] | undefined>(() => {
    if (!applications) return undefined;
    const out: WaitingRow[] = [];
    for (const a of applications) {
      if (a.brand_status === "new")
        out.push({ key: `a:${a.id}`, type: "application", application: a, since: a.created_at });
      for (const p of a.posts ?? [])
        if (!p.confirmed_by_brand_at)
          out.push({ key: `v:${p.id}`, type: "video", application: a, since: p.created_at });
    }
    return out.sort((x, y) => x.since.localeCompare(y.since)).slice(0, WAITING);
  }, [applications]);

  const columns = useMemo<ColumnDef<WaitingRow>[]>(
    () => [
      {
        id: "name",
        header: t("home.col.name"),
        meta: { width: "minmax(240px, 1fr)" },
        cell: ({ row: { original: r } }) => {
          const c = r.application.creator;
          return (
            <span className="flex min-w-0 items-center gap-2.5">
              <Avatar name={c?.display_name || "?"} src={c?.avatar_url} />
              <span className="min-w-0 truncate font-medium">{c?.display_name || "–"}</span>
              {c?.handle && (
                <span className="min-w-0 shrink truncate text-[13px] text-muted-foreground">@{c.handle}</span>
              )}
            </span>
          );
        },
      },
      {
        id: "type",
        header: t("home.col.type"),
        meta: { width: "120px" },
        cell: ({ row: { original: r } }) => {
          const Icon = WAITING_ICON[r.type];
          return (
            <span className="inline-flex h-[22px] items-center gap-[5px] rounded-full bg-secondary pr-[9px] pl-[7px] text-xs font-medium text-secondary-foreground">
              <Icon className="size-3.5 shrink-0" />
              {t(`home.type.${r.type}`)}
            </span>
          );
        },
      },
      {
        id: "listing",
        header: t("applications.col.listing"),
        meta: { width: "minmax(160px, 0.8fr)", className: "text-muted-foreground" },
        cell: ({ row }) => (
          <span className="block truncate">{row.original.application.campaign.title ?? tm("untitled")}</span>
        ),
      },
      {
        id: "age",
        header: t("home.col.age"),
        meta: { width: "96px" },
        cell: ({ row: { original: r } }) => (
          <span
            className={cn(
              "whitespace-nowrap tabular-nums",
              hoursSince(r.since) > 24 ? "font-medium text-destructive" : "text-foreground",
            )}
          >
            {formatAge(r.since, lang)}
          </span>
        ),
      },
      {
        id: "open",
        header: () => <span className="sr-only">{t("home.col.open")}</span>,
        meta: { width: "20px" },
        cell: () => <AltArrowRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />,
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, lang],
  );

  return (
    <Card
      padding="none"
      title={t("home.waiting")}
      titleId="home-waiting"
      className="px-6 pt-5 pb-3.5 max-md:px-4 max-md:pt-4 max-md:pb-2"
      actions={
        <Link href="/brand/applications?status=new" className={ALL_LINK}>
          {t("common.all")}
          <AltArrowRightIcon aria-hidden="true" className="size-4" />
        </Link>
      }
    >
      {rows?.length === 0 ? (
        <p className="m-0 content-in pb-2 text-muted-foreground">{t("home.waitingNone")}</p>
      ) : (
        <DataTable
          label={t("home.waiting")}
          columns={columns}
          data={rows}
          loading={loading}
          skeletonRows={6}
          getRowId={(r) => r.key}
          onRowClick={(r) => router.push(`/brand/applications?open=${r.application.id}`)}
          mobileRow={(r) => {
            const c = r.application.creator;
            const Icon = WAITING_ICON[r.type];
            return {
              avatar: <Avatar name={c?.display_name || "?"} src={c?.avatar_url} size={40} />,
              title: c?.display_name || "–",
              subtitle: (
                <span className="inline-flex items-center gap-1">
                  <Icon aria-hidden="true" className="size-3.5 shrink-0" />
                  {t(`home.type.${r.type}`)}
                </span>
              ),
              meta: formatAge(r.since, lang),
              danger: hoursSince(r.since) > 24,
            };
          }}
        />
      )}
    </Card>
  );
}
