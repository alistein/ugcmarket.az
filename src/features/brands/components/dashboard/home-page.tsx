"use client";

import { AltArrowRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { CheckCircleIcon as CheckCircleBoldIcon } from "@solar-icons/react/bold/check-circle";
import { ArrowRightIcon } from "@solar-icons/react/linear/arrow-right";
import { InboxLineIcon } from "@solar-icons/react/linear/inbox-line";
import { VideoFramePlayVerticalIcon } from "@solar-icons/react/linear/video-frame-play-vertical";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { type ReactNode, useMemo, useState } from "react";
import { z } from "zod";
import { Avatar } from "@/components/dashboard/avatar";
import { Card } from "@/components/dashboard/card";
import { type ColumnDef, DataTable } from "@/components/dashboard/data-table";
import { formatAge, formatDate, formatDateTime, hoursSince } from "@/components/dashboard/format";
import { useT } from "@/components/dashboard/i18n";
import { PageHeader } from "@/components/dashboard/page-header";
import { PhoneActionBar } from "@/components/dashboard/phone-action-bar";
import { SegmentedControl } from "@/components/dashboard/segmented-control";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { type BrandApplication, useBrandApplications, useBrandOverview } from "@/features/applications/hooks";
import { hrefFor, LOOK } from "@/features/brands/components/dashboard/notifications-page";
import { StatCards } from "@/features/brands/components/dashboard/stat-cards";
import { useMyBrand } from "@/features/brands/hooks";
import { type FeedItem, useBrandFeed, useMarkFeedRead } from "@/features/brands/notification-hooks";
import { daysLeft } from "@/features/campaigns/components/listing-card";
import { useMyCampaigns } from "@/features/campaigns/hooks";
import { Link, useRouter } from "@/i18n/navigation";
import { useIsPhone } from "@/lib/use-is-phone";
import { useUrlState } from "@/lib/use-url-state";
import { cn } from "@/lib/utils";
import { BRAND_PERIODS, BrandPeriod } from "@/schemas";

const ALL_LINK =
  "inline-flex h-9 press items-center gap-0.5 font-medium text-muted-foreground hover:text-foreground max-md:-mr-1 max-md:h-11";
/** ?period=7d|30d|90d; no key = all time. */
const SEARCH = z.object({ period: BrandPeriod.optional().catch(undefined) });

/**
 * Əsas, laid out like the admin panel's İcmal: four numbers, the latest listings live next to what just
 * happened, and below them who is waiting for the brand (new applicants and videos nobody has opened).
 * `ready` is false while the brand itself still loads: the page then shows its skeletons.
 */
export function HomePage({ ready = true }: { ready?: boolean }) {
  const { t } = useT();
  const phone = useIsPhone();
  const [search, setSearch] = useUrlState(SEARCH);
  const period = search.period ?? "all";
  const overview = useBrandOverview(period, ready);
  const inbox = useBrandApplications(ready);
  const guide = useGuideSteps(ready ? inbox.data : undefined);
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
      <PendingBanner applications={inbox.data} />
      {/* Two columns: four short numbers with "Gözləyənlər" (who waits for an answer) right under them,
          and beside them the setup guide (while it lasts) over "Bildirişlər"; "Son elanlar" closes the
          page at full width. Phones: one column, in reading order. */}
      <div className="flex flex-wrap items-stretch gap-5 max-md:flex-col max-md:flex-nowrap">
        <div className="flex min-w-0 flex-[2_1_520px] flex-col gap-5 max-md:contents">
          <StatCards compact stats={overview.data?.stats} className="grid-cols-4 max-md:order-1" />
          <WaitingCard applications={inbox.data} loading={!inbox.data && !inbox.isError} />
        </div>
        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-5 max-md:contents">
          {guide && GUIDE_STEPS.some((s) => !guide.steps[s]) && (
            <GuideCard steps={guide.steps} profile={guide.profile} />
          )}
          <EventsCard ready={ready} />
        </div>
      </div>
      <ListingsCard />
      {phone && <PhoneActionBar>{create}</PhoneActionBar>}
    </>
  );
}

/**
 * The one thing to do first: creators who applied and nobody has answered yet. A coral promo card
 * (founders, 2026-12-18): white title and the longest wait, one white pill button, and on the right a
 * mailbox illustration rising out of the bottom-right corner (decorative, aria-hidden). Shown only while
 * something waits. Static: it appears once with the page (`content-in`), nothing loops.
 */
function PendingBanner({ applications }: { applications: BrandApplication[] | undefined }) {
  const { t, lang } = useT();
  const pending = useMemo(
    () =>
      applications
        ?.filter((a) => a.brand_status === "new")
        .sort((x, y) => x.created_at.localeCompare(y.created_at)),
    [applications],
  );
  if (!pending?.length) return null;
  return (
    <section
      aria-labelledby="home-pending"
      className="relative isolate content-in overflow-hidden rounded-[22px] bg-linear-to-br from-[color-mix(in_oklch,var(--primary),black_6%)] via-primary to-[color-mix(in_oklch,var(--primary),white_28%)] p-7 text-primary-foreground shadow-card max-md:p-5"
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
          <h2
            id="home-pending"
            className="m-0 flex flex-wrap items-baseline gap-x-3 font-bold tracking-[-0.025em]"
          >
            <span className="text-[64px] leading-none tracking-[-0.04em] tabular-nums max-md:text-5xl">
              {pending.length}
            </span>
            <span className="text-[32px] leading-tight max-md:text-2xl">
              {t("home.pending.waiting", { n: pending.length })}
            </span>
          </h2>
          <p className="m-0 mt-1 text-sm text-white/85 tabular-nums">
            {t("home.pending.oldest", { age: formatAge(pending[0].created_at, lang) })}
          </p>
          <Button
            size="dash"
            nativeButton={false}
            className="mt-6 h-11 bg-white px-5 text-primary shadow-(--shadow-raised) hover:bg-white/90 has-data-[icon=inline-end]:pr-5 max-md:px-5"
            render={<Link href="/brand/applications?status=new" />}
          >
            {t("home.pending.cta")}
            <ArrowRightIcon aria-hidden="true" data-icon="inline-end" className="size-4" />
          </Button>
        </div>

        {/* Mailbox illustration rising out of the bottom-right corner, cropped by the card's edge
            (decorative). Phones: the text and button are enough. */}
        <Image
          src="/images/dashboard/mailbox.png"
          alt=""
          aria-hidden="true"
          width={366}
          height={400}
          priority
          className="pointer-events-none absolute -right-4 -bottom-14 h-[150%] w-auto rotate-[-6deg] select-none max-md:hidden"
        />
      </div>
    </section>
  );
}

/**
 * After a creator is accepted the deal is agreed on Instagram, which the platform cannot see, so the
 * guide has no "contact" step (spec "Collaboration video"): choosing ends with an accept, and the next
 * thing the brand can see is the creator's video link.
 */
const GUIDE_STEPS = ["profile", "listing", "applications", "choose", "video"] as const;
type GuideStep = (typeof GUIDE_STEPS)[number];
const GUIDE_HREF: Record<GuideStep, string> = {
  profile: "/brand/profile",
  listing: "/brand/campaigns/new",
  applications: "/brand/campaigns",
  choose: "/brand/applications?status=new",
  video: "/brand/applications?status=accepted",
};
/** A finished step stays a link: it opens what the step produced, not the place to do it again. */
const GUIDE_DONE_HREF: Record<GuideStep, string> = {
  profile: "/brand/profile",
  listing: "/brand/campaigns",
  applications: "/brand/applications",
  choose: "/brand/applications?status=accepted",
  video: "/brand/applications?status=accepted",
};

/**
 * "İlk əməkdaşlığınız": a one-time guide through the first deal, next to the numbers. Each step is
 * worked out from data the page already has (the brand exists, its listings, its applications and
 * their videos); open steps link to where they are done, finished ones to their result. Gone for good once all five are done,
 * and hidden while the data loads so it never flashes. Static: no animation (seen a few times).
 */
function GuideCard({
  steps,
  profile,
}: {
  steps: Record<GuideStep, boolean>;
  /** Filled parts of the brand profile; the profile step is done when all are. */
  profile: { done: number; total: number };
}) {
  const { t } = useT();
  const done = GUIDE_STEPS.filter((s) => steps[s]).length;
  const pct = Math.round((done / GUIDE_STEPS.length) * 100);
  return (
    <Card
      padding="none"
      title={t("home.guide.title")}
      titleId="home-guide"
      className="min-w-0 gap-3 px-6 pt-5 pb-4 max-md:order-2 max-md:px-4 max-md:pt-4"
    >
      <div className="flex flex-col gap-2">
        <span className="text-[13px] text-muted-foreground tabular-nums">
          {t("home.guide.progress", { done, total: GUIDE_STEPS.length })}
        </span>
        <div className="flex items-center gap-3">
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            aria-labelledby="home-guide"
            className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
          >
            <div className="h-full rounded-full bg-mint-ink" style={{ width: `${pct}%` }} />
          </div>
          <span className="w-10 text-right text-[13px] font-semibold tabular-nums">{pct}%</span>
        </div>
      </div>
      <ol className="m-0 -mx-2 flex list-none flex-col p-0">
        {GUIDE_STEPS.map((s) => {
          const ok = steps[s];
          // A half-filled profile: the circle fills like a pie, and the text says how far it is.
          const partial = s === "profile" && !ok && profile.done > 0;
          const body = (
            <>
              {ok ? (
                // Solar draws its circle at 20 of 24 units: at 24px it matches the 20px circles below.
                <CheckCircleBoldIcon aria-hidden="true" className="-m-0.5 size-6 shrink-0 text-mint-ink" />
              ) : partial ? (
                // A pie that fills clockwise from 12 o'clock, inside a thin ring.
                <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5 shrink-0 text-mint-ink">
                  <circle cx="10" cy="10" r="9.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  <circle
                    cx="10"
                    cy="10"
                    r="4.75"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="9.5"
                    pathLength={100}
                    strokeDasharray={`${(profile.done / profile.total) * 100} 100`}
                    transform="rotate(-90 10 10)"
                  />
                </svg>
              ) : (
                <span
                  aria-hidden="true"
                  className="size-5 shrink-0 rounded-full border-[1.5px] border-border"
                />
              )}
              <span className={cn("truncate", ok && "text-muted-foreground")}>
                {t(`home.guide.step.${s}`)}
                {partial && (
                  <span className="text-muted-foreground tabular-nums">
                    {" "}
                    ({t("home.guide.partial", { done: profile.done, total: profile.total })})
                  </span>
                )}
              </span>
              {ok && <span className="sr-only">{t("home.guide.done")}</span>}
            </>
          );
          return (
            <li key={s}>
              <Link
                href={ok ? GUIDE_DONE_HREF[s] : GUIDE_HREF[s]}
                className="flex h-8 items-center gap-2.5 rounded-[10px] px-2 transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring max-md:h-11"
              >
                {body}
              </Link>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/** The guide's steps from what the page already loads; undefined while any of it is still loading. */
function useGuideSteps(applications: BrandApplication[] | undefined) {
  const mine = useMyCampaigns(true, true);
  const brand = useMyBrand();
  return useMemo(() => {
    if (!applications || !mine.data || brand.data === undefined) return undefined;
    // Name and category come with setup; the rest of the profile can wait, so it counts in parts.
    const b = brand.data;
    const c = b?.brand_contacts;
    const parts = [b?.logo_url, b?.about, b?.website, c?.instagram || c?.phone || c?.email];
    const profile = { done: parts.filter(Boolean).length, total: parts.length };
    const steps: Record<GuideStep, boolean> = {
      profile: profile.done === profile.total,
      listing: mine.data.some((x) => x.status !== "draft"),
      applications: applications.length > 0,
      choose: applications.some((a) => a.brand_status === "accepted"),
      video: applications.some((a) => (a.posts?.length ?? 0) > 0),
    };
    return { steps, profile };
  }, [applications, mine.data, brand.data]);
}

const LISTINGS = 5;
/** "Son elanlar" rows on one grid (listing, applications, action) so counts line up. Phones drop the action. */
const LIST_ROW = "grid grid-cols-[minmax(0,1fr)_168px_112px] max-sm:grid-cols-[minmax(0,1fr)_auto]";
const LIST_CELL = "flex min-w-0 items-center px-3";
/** Rows run to the card's edges with a hairline between them (none above the first), like Gözləyənlər. */
const LIST_DIVIDER = "border-t border-border/70 px-3 first:border-t-0 max-md:px-1";

/** One small fact under a listing title, as words in a soft grey chip; `title` adds detail on hover. */
function Fact({ title, danger, children }: { title?: string; danger?: boolean; children: ReactNode }) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex h-[22px] items-center rounded-full bg-foreground/10 px-2 whitespace-nowrap",
        danger && "font-medium text-destructive",
      )}
    >
      {children}
    </span>
  );
}

/**
 * "Son elanlar" (in place of the admin's targets): the newest live listings. Each row: the title with
 * days left, creators wanted and views under it; on the right how many applied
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
      className="min-w-0 gap-3 px-6 pt-5 pb-1 max-md:px-4 max-md:pt-4 max-md:pb-2"
      actions={
        <Link href="/brand/campaigns?status=published" className={ALL_LINK}>
          {t("common.all")}
          <AltArrowRightIcon aria-hidden="true" className="size-4" />
        </Link>
      }
    >
      <div className={cn("-mx-6 max-md:-mx-4", cold && shown && "content-in")}>
        {/* Column heads like the dashboard tables: a soft band with a hairline under it. Phones: none. */}
        <div
          aria-hidden="true"
          className={cn(
            LIST_ROW,
            "h-10 border-b border-border/70 bg-muted/60 px-3 text-xs font-medium text-muted-foreground max-sm:hidden",
          )}
        >
          <span className={LIST_CELL}>{t("applications.col.listing")}</span>
          <span className={LIST_CELL}>{t("nav.applications")}</span>
          <span className={LIST_CELL} />
        </div>
        <ul className="m-0 list-none p-0">
          {!shown ? (
            Array.from({ length: 3 }, (_, i) => (
              <li key={i} aria-hidden="true" className={cn(LIST_ROW, LIST_DIVIDER, "h-16")}>
                <span className={cn(LIST_CELL, "flex-col items-start justify-center gap-2")}>
                  <Skeleton className="h-3.5 w-56 max-w-full rounded-full" />
                  <Skeleton className="h-3 w-40 rounded-full" />
                </span>
                <span className={LIST_CELL}>
                  <Skeleton className="h-4 w-24 rounded-full" />
                </span>
                <span className={cn(LIST_CELL, "max-sm:hidden")} />
              </li>
            ))
          ) : shown.length === 0 ? (
            <li className={cn(LIST_DIVIDER, "px-6 py-3 max-md:px-4")}>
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
              return (
                <li
                  key={c.id}
                  className={cn(
                    LIST_ROW,
                    LIST_DIVIDER,
                    "transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted/50",
                  )}
                >
                  <Link
                    href={`/brand/campaigns?open=${c.id}`}
                    className="col-span-2 grid min-h-16 grid-cols-subgrid outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                  >
                    <span className={cn(LIST_CELL, "flex-col items-start justify-center gap-0.5 py-2.5")}>
                      <span className="max-w-full truncate text-[15px] font-medium">
                        {c.title ?? tm("untitled")}
                      </span>
                      {/* Facts as icon + value; the full sentence is the tooltip and the accessible name. */}
                      <span className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                        <Fact
                          title={left ? formatDate(c.deadline, lang) : undefined}
                          danger={left !== null && left <= 3}
                        >
                          {left === null
                            ? t("home.listing.noDeadline")
                            : left === 0
                              ? t("listings.lastDay")
                              : t("home.listing.left", { n: left })}
                        </Fact>
                        {!!c.creators_needed && (
                          <Fact>{t("home.listing.needed", { n: c.creators_needed })}</Fact>
                        )}
                        <Fact>{t("home.listing.views", { n: c.views })}</Fact>
                      </span>
                    </span>
                    <span className={LIST_CELL}>
                      {count === 0 ? (
                        <span className="text-[13px] text-muted-foreground">{t("home.listing.none")}</span>
                      ) : (
                        <>
                          <span className="flex flex-col leading-tight tabular-nums max-sm:items-end">
                            <span className="font-semibold whitespace-nowrap">
                              {t("home.listing.applications", { n: count })}
                            </span>
                            {c.new_applications > 0 && (
                              <span className="text-xs font-medium text-destructive">
                                {t("home.listing.new", { n: c.new_applications })}
                              </span>
                            )}
                          </span>
                        </>
                      )}
                    </span>
                  </Link>
                  {/* Straight to this listing's applicants (the new ones first, if any). Phones: the row is enough. */}
                  <span className={cn(LIST_CELL, "justify-center max-sm:hidden")}>
                    {count > 0 && (
                      <Link
                        href={`/brand/applications?campaign=${c.id}${c.new_applications > 0 ? "&status=new" : ""}`}
                        className={buttonVariants({ variant: "soft", size: "sm" })}
                      >
                        {t("home.review")}
                      </Link>
                    )}
                  </span>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </Card>
  );
}

const PHONE_EVENTS = 5;

/**
 * "Son hadisələr", the admin's live feed: condensed rows (who in bold, what in grey, when on the right),
 * newest first, polled every minute. Rows that arrive after the first load enter with `feed-in`. On
 * desktop the card takes its height from "Son elanlar" and clips the rest; "Hamısı" opens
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
    <div className="relative min-h-[272px] min-w-0 max-md:order-4 max-md:min-h-0 md:flex-1">
      <Card
        padding="none"
        title={
          <span className="inline-flex items-center gap-3">
            {t("nav.notifications")}
            <span className="inline-flex items-center gap-1.5 text-xs font-medium tracking-normal text-mint-ink">
              <span aria-hidden="true" className="size-1.5 live-dot rounded-full bg-current" />
              {t("home.live")}
            </span>
          </span>
        }
        titleId="home-events"
        className="absolute inset-0 overflow-hidden px-6 pt-5 pb-0 max-md:static max-md:px-4 max-md:pb-2"
        actions={
          <Link href="/brand/notifications" className={ALL_LINK}>
            {t("common.all")}
            <AltArrowRightIcon aria-hidden="true" className="size-4" />
          </Link>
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
 * yet (team status "new"), and accepted creators who shared their published video that nobody on the
 * team has opened yet. The age turns red after 24 hours; a row opens the applicant's sheet in the inbox
 * (an accepted applicant's sheet starts with the video, and opening it marks the video seen).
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
        if (!p.seen_by_brand_at)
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
          const Icon = WAITING_ICON[r.type];
          return (
            <span className="flex min-w-0 items-center gap-2.5">
              <Avatar name={c?.display_name || "?"} src={c?.avatar_url} />
              <span className="min-w-0 truncate font-medium">{c?.display_name || "–"}</span>
              {/* What waits: an application or a shared video (phones say it in the subtitle). */}
              <span className="inline-flex shrink-0 items-center gap-1 text-[13px] text-muted-foreground">
                <Icon aria-hidden="true" className="size-3.5 shrink-0" />
                {t(`home.type.${r.type}`)}
              </span>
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
        meta: { width: "88px", className: "justify-end" },
        // The whole row opens the applicant; this only says so (a span, not a second control).
        cell: () => (
          <span aria-hidden="true" className={buttonVariants({ variant: "soft", size: "sm" })}>
            {t("home.review")}
          </span>
        ),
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
      className="min-w-0 px-6 pt-5 pb-1 max-md:order-3 max-md:px-4 max-md:pt-4 max-md:pb-2 md:flex-1"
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
