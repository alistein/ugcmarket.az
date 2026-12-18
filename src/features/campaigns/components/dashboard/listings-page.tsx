"use client";

import { AddCircleIcon } from "@solar-icons/react/linear/add-circle";
import { AltArrowRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { ClockCircleIcon } from "@solar-icons/react/linear/clock-circle";
import { HashtagIcon } from "@solar-icons/react/linear/hashtag";
import { ListIcon } from "@solar-icons/react/linear/list";
import { ShieldCheckIcon } from "@solar-icons/react/linear/shield-check";
import { UsersGroupRoundedIcon } from "@solar-icons/react/linear/users-group-rounded";
import { WalletMoneyIcon } from "@solar-icons/react/linear/wallet-money";
import { WidgetIcon } from "@solar-icons/react/linear/widget";
import { useTranslations } from "next-intl";
import { type ReactNode, useMemo } from "react";
import { z } from "zod";
import { Card } from "@/components/dashboard/card";
import {
  type ColumnDef,
  DataTable,
  type MobileRow,
  sortOptionsFrom,
  type TableSort,
} from "@/components/dashboard/data-table";
import { FilterBar, FilterSelect } from "@/components/dashboard/filter-bar";
import { formatNumber, formatPercent } from "@/components/dashboard/format";
import { useT } from "@/components/dashboard/i18n";
import { InfoPopover } from "@/components/dashboard/info-popover";
import { PageHeader } from "@/components/dashboard/page-header";
import { PhoneActionBar } from "@/components/dashboard/phone-action-bar";
import { SearchInput } from "@/components/dashboard/search-input";
import { SegmentedControl } from "@/components/dashboard/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { useIsPhone } from "@/lib/use-is-phone";
import { useSheetHistory } from "@/lib/use-sheet-history";
import { useUrlState } from "@/lib/use-url-state";
import { cn } from "@/lib/utils";
import { useBrandOverview } from "@/features/applications/hooks";
import { StatCards } from "@/features/brands/components/dashboard/stat-cards";
import { type MyCampaign, useMyCampaigns } from "../../hooks";
import {
  applicationsOf,
  PAY_KINDS,
  type PayKind,
  payKind,
  ROW_STATUSES,
  type RowStatus,
  deadlineLeft,
  engagementOf,
  rowStatus,
} from "./listing-lib";
import { DeadlineText, ListingStatusPill, usePayLabel } from "./listing-bits";
import { ListingSheet } from "./listing-sheet";

const SORTS = ["applications", "views", "deadline", "created"] as const;

/** Everything the screen is "in" lives in the URL: search, filters, sort, the open listing and its tab. */
const searchSchema = z.object({
  q: z.string().optional().catch(undefined),
  status: z.enum(ROW_STATUSES).optional().catch(undefined),
  pay: z.enum(PAY_KINDS).optional().catch(undefined),
  category: z.string().optional().catch(undefined),
  sort: z.enum(SORTS).optional().catch(undefined),
  dir: z.enum(["asc", "desc"]).optional().catch(undefined),
  open: z.string().optional().catch(undefined),
  tab: z.enum(["applications"]).optional().catch(undefined),
  /** Desktop layout: the table (no key) or a grid of cards. */
  view: z.enum(["grid"]).optional().catch(undefined),
});
type Search = z.infer<typeof searchSchema>;

/** A translator for taxonomy keys that may be unknown (old rows): falls back to the raw value. */
/** A small fact under a listing title: an icon and words, same size as the chips on Əsas but without the fill. */
const CHIP = "inline-flex h-[22px] items-center gap-1 px-2 whitespace-nowrap first:pl-0";

function useCategoryLabel() {
  const tt = useTranslations("taxonomy.categories");
  return (v: string) => (tt.has(v as never) ? tt(v as never) : v);
}

/** /brand/campaigns: the brand's listings as a table (wiki decisions/brand-dashboard, D12). */
export function ListingsPage() {
  const { t, lang } = useT();
  const tm = useTranslations("campaign.mine");
  const tc = useTranslations("taxonomy.compensation");
  const categoryLabel = useCategoryLabel();
  const payLabel = usePayLabel();
  const phone = useIsPhone();
  const [search, set] = useUrlState(searchSchema);
  const list = useMyCampaigns();
  // The same four numbers as Əsas, all time.
  const overview = useBrandOverview("all");
  const sheet = useSheetHistory();

  const all = list.data;
  const q = search.q?.trim().toLocaleLowerCase(lang) ?? "";
  // One predicate per filter, so each dropdown can offer only the values the others still allow.
  const tests = useMemo(
    () => ({
      q: (c: MyCampaign) => !q || (c.title ?? "").toLocaleLowerCase(lang).includes(q),
      // Archived listings are put away: they show only when asked for.
      status: (c: MyCampaign) => (search.status ? rowStatus(c) === search.status : !c.archived_at),
      pay: (c: MyCampaign) => !search.pay || payKind(c) === search.pay,
      category: (c: MyCampaign) => !search.category || c.category === search.category,
    }),
    [q, lang, search.status, search.pay, search.category],
  );
  const matching = (skip?: keyof typeof tests) =>
    (all ?? []).filter((c) =>
      (Object.keys(tests) as (keyof typeof tests)[]).every((k) => k === skip || tests[k](c)),
    );

  const sort: TableSort | null = search.sort ? { id: search.sort, dir: search.dir ?? "desc" } : null;
  const rows = useMemo(() => {
    if (!all) return undefined;
    const value = (c: MyCampaign) =>
      sort?.id === "applications"
        ? applicationsOf(c)
        : sort?.id === "views"
          ? c.views
          : sort?.id === "deadline"
            ? (c.deadline ?? "")
            : c.created_at;
    const sign = sort?.dir === "asc" ? 1 : -1;
    return all
      .filter((c) => Object.values(tests).every((test) => test(c)))
      .sort((a, b) => {
        const x = value(a);
        const y = value(b);
        return (x < y ? -1 : x > y ? 1 : 0) * sign || b.created_at.localeCompare(a.created_at);
      });
  }, [all, tests, sort?.id, sort?.dir]);

  const facet = <T extends string>(
    skip: keyof typeof tests,
    of: (c: MyCampaign) => T | null,
    order?: readonly T[],
  ) => {
    const seen = new Set<T>();
    for (const c of matching(skip)) {
      const v = of(c);
      if (v) seen.add(v);
    }
    return order ? order.filter((v) => seen.has(v)) : [...seen];
  };
  // Without a status filter archived rows are hidden, so the status list is built from every row.
  const statuses = ROW_STATUSES.filter((s) =>
    (all ?? []).some((c) => rowStatus(c) === s && tests.q(c) && tests.pay(c) && tests.category(c)),
  );
  const pays = facet("pay", payKind, PAY_KINDS);
  const categories = facet("category", (c) => c.category).sort((a, b) =>
    categoryLabel(a).localeCompare(categoryLabel(b), lang),
  );

  // A row or card opens the listing's sheet; "Müraciətlərə baxın" opens it on its applications tab.
  const openListing = (c: MyCampaign, tab?: "applications") => {
    sheet.opened();
    set({ open: c.id, tab }, { history: sheet.history });
  };

  const columns = useMemo<ColumnDef<MyCampaign>[]>(
    () => [
      {
        id: "title",
        header: t("listings.col.listing"),
        // The title (up to two lines), then days left and creators wanted, each with an icon.
        // A little right padding keeps long titles clear of the status pills.
        cell: ({ row: { original: c } }) => {
          return (
            <span className="flex min-w-0 flex-col gap-1.5 pr-4">
              <span className="line-clamp-2 text-[15px] leading-snug font-medium whitespace-normal">
                {c.title ?? tm("untitled")}
              </span>
              <ListingFacts listing={c} />
            </span>
          );
        },
        meta: { width: "minmax(220px, 1fr)" },
      },
      {
        id: "status",
        header: t("listings.col.status"),
        cell: ({ row }) => <ListingStatusPill size="sm" status={rowStatus(row.original)} />,
        meta: { width: "136px" },
      },
      {
        id: "pay",
        header: t("listings.col.pay"),
        cell: ({ row }) => (
          <span className="font-medium whitespace-nowrap tabular-nums">{payLabel(row.original)}</span>
        ),
        meta: { width: "112px" },
      },
      {
        id: "views",
        header: t("listings.col.views"),
        cell: ({ row }) => <Count n={row.original.views} />,
        meta: { width: "120px", align: "center", sortable: true },
      },
      {
        id: "applications",
        header: t("listings.col.applications"),
        // Centred in the shaded cell. The count sits on the same line as the other numbers; the new ones hang under it in red.
        cell: ({ row: { original: c } }) => (
          <span className="relative tabular-nums">
            <Count n={applicationsOf(c)} />
            {c.new_applications > 0 && (
              <span className="absolute top-full left-1/2 -translate-x-1/2 text-xs font-medium whitespace-nowrap text-destructive">
                {t("listings.newCount", { n: c.new_applications })}
              </span>
            )}
          </span>
        ),
        meta: { width: "132px", align: "center", sortable: true, highlight: true },
      },
      {
        id: "engagement",
        header: t("listings.col.engagement"),
        // Applications per 100 views, all time; nothing to show without views.
        cell: ({ row: { original: c } }) => {
          const rate = engagementOf(c);
          return rate === null ? (
            <span className="text-muted-foreground">–</span>
          ) : (
            <span className="font-medium">{formatPercent(rate, 1)}</span>
          );
        },
        meta: {
          width: "88px",
          align: "center",
          info: <InfoPopover label={t("listings.er.label")}>{t("listings.er.text")}</InfoPopover>,
        },
      },
      {
        id: "review",
        header: () => <span className="sr-only">{t("listings.toApplicants")}</span>,
        // Straight to this listing's applicants (the new ones first); the row itself opens the listing.
        cell: ({ row: { original: c } }) => (
          <ApplicantsButton listing={c} onOpen={(l) => openListing(l, "applications")} />
        ),
        meta: { width: "152px", align: "right", className: "overflow-visible" },
      },
    ],
    // `payLabel` and `tm` are stable per language; `openListing` only writes the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, lang],
  );

  const mobileRow = (c: MyCampaign): MobileRow => ({
    title: c.title ?? tm("untitled"),
    subtitle: (
      <>
        {payLabel(c)} · <DeadlineText listing={c} />
      </>
    ),
    status: <ListingStatusPill size="sm" status={rowStatus(c)} />,
    meta: formatNumber(applicationsOf(c)),
  });

  const refine = (p: Partial<Search>) => set(p);
  const onSortChange = (s: TableSort) => set({ sort: s.id as Search["sort"], dir: s.dir });
  const hasFilters = !!(search.status || search.pay || search.category);
  const opened = search.open ? all?.find((c) => c.id === search.open) : undefined;
  // The grid is a desktop layout; phones always get the list.
  const grid = search.view === "grid" && !phone;

  const create = (
    <Button size="dash" nativeButton={false} render={<Link href="/brand/campaigns/new" />}>
      <AddCircleIcon className="size-4" />
      {t("listings.new")}
    </Button>
  );

  return (
    <>
      <PageHeader
        title={t("nav.listings")}
        count={all ? all.filter((c) => !c.archived_at).length : undefined}
      >
        {!phone && create}
      </PageHeader>

      <StatCards stats={overview.data?.stats} className="grid-cols-4" />

      {list.isError && (
        <p role="alert" className="m-0 text-destructive">
          {t("common.loadFailed")}
        </p>
      )}

      <div className="flex items-start gap-3">
        <FilterBar
          className="min-w-0 flex-1"
          search={
            <SearchInput
              value={search.q ?? ""}
              label={t("listings.searchLabel")}
              onChange={(v) => refine({ q: v || undefined })}
            />
          }
          canClear={hasFilters}
          onClear={() => refine({ status: undefined, pay: undefined, category: undefined })}
          sort={{ options: sortOptionsFrom(columns), value: sort, onChange: onSortChange }}
        >
          <FilterSelect
            name={t("listings.filter.status")}
            icon={<ShieldCheckIcon />}
            value={search.status ?? ""}
            options={statuses.map((v) => ({
              value: v,
              label: v === "archived" ? t("listings.archived") : tm(`status.${v}`),
            }))}
            onChange={(v) => refine({ status: (v || undefined) as RowStatus | undefined })}
          />
          <FilterSelect
            name={t("listings.filter.pay")}
            icon={<WalletMoneyIcon />}
            value={search.pay ?? ""}
            options={pays.map((v) => ({ value: v, label: tc(v) }))}
            onChange={(v) => refine({ pay: (v || undefined) as PayKind | undefined })}
          />
          <FilterSelect
            name={t("listings.filter.category")}
            icon={<HashtagIcon />}
            value={search.category ?? ""}
            options={categories.map((v) => ({ value: v, label: categoryLabel(v) }))}
            onChange={(v) => refine({ category: v || undefined })}
          />
        </FilterBar>
        {!phone && (
          <SegmentedControl
            label={t("listings.view.label")}
            value={grid ? "grid" : "list"}
            onChange={(v) => set({ view: v === "grid" ? "grid" : undefined })}
            segments={[
              {
                value: "list",
                label: (
                  <>
                    <ListIcon aria-hidden="true" className="size-4" />
                    {t("listings.view.list")}
                  </>
                ),
              },
              {
                value: "grid",
                label: (
                  <>
                    <WidgetIcon aria-hidden="true" className="size-4" />
                    {t("listings.view.grid")}
                  </>
                ),
              },
            ]}
          />
        )}
      </div>

      {grid ? (
        <ListingGrid rows={rows} loading={list.isPending} selectedId={search.open} onOpen={openListing} />
      ) : (
        <Card padding="table">
          <DataTable
            label={t("nav.listings")}
            columns={columns}
            data={rows}
            loading={list.isPending}
            minWidth={1100}
            tall
            getRowId={(r) => r.id}
            sort={sort}
            onSortChange={onSortChange}
            onRowClick={(c) => openListing(c)}
            selectedId={search.open ?? null}
            mobileRow={mobileRow}
          />
        </Card>
      )}

      {phone && <PhoneActionBar>{create}</PhoneActionBar>}

      <ListingSheet
        id={search.open}
        listing={opened}
        loading={list.isPending}
        tab={search.tab ?? "overview"}
        onTabChange={(tab) => set({ tab: tab === "overview" ? undefined : tab })}
        onClose={() => sheet.close(() => set({ open: undefined, tab: undefined }))}
      />
    </>
  );
}

/** Days left and creators wanted, each an icon and words; days left turns red in the last 3 days. */
function ListingFacts({ listing: c }: { listing: MyCampaign }) {
  const { t } = useT();
  const left = deadlineLeft(c);
  if (!c.deadline && !c.creators_needed) return null;
  return (
    <span className="flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
      {c.deadline && (
        <span className={cn(CHIP, left !== null && left <= 3 && "text-destructive")}>
          <ClockCircleIcon aria-hidden="true" className="size-3.5 shrink-0" />
          <DeadlineText listing={c} />
        </span>
      )}
      {!!c.creators_needed && (
        <span className={CHIP}>
          <UsersGroupRoundedIcon aria-hidden="true" className="size-3.5 shrink-0" />
          {t("home.listing.needed", { n: c.creators_needed })}
        </span>
      )}
    </span>
  );
}

/**
 * "Müraciətlərə baxın": the one action on a row or card. Opens the listing's sheet on its applications
 * tab (the full Müraciətlər screen is a link from there). Nothing for a listing without applicants.
 */
function ApplicantsButton({ listing: c, onOpen }: { listing: MyCampaign; onOpen: (c: MyCampaign) => void }) {
  const { t } = useT();
  if (applicationsOf(c) === 0) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onOpen(c);
      }}
      onKeyDown={(e) => e.stopPropagation()}
      className={buttonVariants({ variant: "soft", size: "sm" })}
    >
      {t("listings.toApplicants")}
    </button>
  );
}

/**
 * Grid view (desktop): one card per listing with the same facts as the table. Title and status on top,
 * days left and creators under it, then pay, views, applications and ER in a row.
 * The card opens the listing like a table row does.
 */
function ListingGrid({
  rows,
  loading,
  selectedId,
  onOpen,
}: {
  rows: MyCampaign[] | undefined;
  loading: boolean;
  selectedId: string | undefined;
  onOpen: (c: MyCampaign, tab?: "applications") => void;
}) {
  const { t } = useT();
  const tm = useTranslations("campaign.mine");
  const payLabel = usePayLabel();
  if (!loading && rows?.length === 0)
    return <p className="m-0 px-1 text-muted-foreground">{t("common.noResults")}</p>;
  return (
    <ul
      aria-label={t("nav.listings")}
      className="m-0 grid list-none grid-cols-3 gap-5 p-0 max-lg:grid-cols-2"
    >
      {loading || !rows
        ? Array.from({ length: 6 }, (_, i) => (
            <li key={i} aria-hidden="true">
              <Card as="article" className="h-full gap-4">
                <Skeleton className="h-4 w-3/4 rounded-full" />
                <Skeleton className="h-3 w-1/2 rounded-full" />
                <Skeleton className="mt-6 h-4 w-full rounded-full" />
              </Card>
            </li>
          ))
        : rows.map((c) => {
            const rate = engagementOf(c);
            const stats: { label: string; title?: string; value: ReactNode }[] = [
              { label: t("listings.col.pay"), value: payLabel(c) },
              {
                label: t("home.stat.views"),
                value: countOrDash(c.views),
              },
              {
                label: t("listings.col.applications"),
                value: (
                  <>
                    {countOrDash(applicationsOf(c))}
                    {c.new_applications > 0 && (
                      <span className="ml-1.5 text-xs font-medium text-destructive">
                        {t("listings.newCount", { n: c.new_applications })}
                      </span>
                    )}
                  </>
                ),
              },
              { label: t("listings.col.engagement"), value: rate === null ? "–" : formatPercent(rate, 1) },
            ];
            return (
              <li key={c.id}>
                <Card
                  as="article"
                  role="button"
                  tabIndex={0}
                  aria-pressed={selectedId === c.id}
                  onClick={() => onOpen(c)}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpen(c);
                    }
                  }}
                  className={cn(
                    "group/card relative h-full cursor-pointer gap-4 outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    // Hover says "this opens": the card lifts 2px onto a deeper shadow and an arrow fades in.
                    // Only transform and opacity move (the shadow is a layer that fades); pointer devices only.
                    "[transition:translate_200ms_var(--ease-out)] after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:opacity-0 after:shadow-[0_14px_32px_-14px_oklch(0.2_0.02_50/0.28)] after:[transition:opacity_200ms_var(--ease-out)]",
                    "[@media(hover:hover)_and_(pointer:fine)]:hover:-translate-y-0.5 [@media(hover:hover)_and_(pointer:fine)]:hover:after:opacity-100",
                    selectedId === c.id && "bg-muted",
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="m-0 line-clamp-2 text-[15px] leading-snug font-medium">
                      {c.title ?? tm("untitled")}
                    </h3>
                    <span className="shrink-0">
                      <ListingStatusPill size="sm" status={rowStatus(c)} />
                    </span>
                  </div>
                  <ListingFacts listing={c} />
                  {/* The arrow sits where "Müraciətlərə baxın" would, so only cards without it get one. */}
                  {applicationsOf(c) === 0 && (
                    <AltArrowRightIcon
                      aria-hidden="true"
                      className="pointer-events-none absolute right-5 bottom-[26px] size-4 text-muted-foreground opacity-0 [transition:opacity_200ms_var(--ease-out),translate_200ms_var(--ease-out)] [@media(hover:hover)_and_(pointer:fine)]:group-hover/card:translate-x-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover/card:opacity-100"
                    />
                  )}
                  <dl className="m-0 mt-auto grid grid-cols-[1.4fr_1fr_1.3fr_0.8fr] gap-3 border-t border-border/70 pt-4">
                    {stats.map((st) => (
                      <div key={st.label} className="flex min-w-0 flex-col gap-1">
                        <dt title={st.title} className="truncate text-xs text-muted-foreground">
                          {st.label}
                        </dt>
                        <dd className="m-0 truncate font-medium whitespace-nowrap tabular-nums">
                          {st.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {applicationsOf(c) > 0 && (
                    <div className="flex justify-end">
                      <ApplicantsButton listing={c} onOpen={(l) => onOpen(l, "applications")} />
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
    </ul>
  );
}

/** A count, or "–" for none, so an empty listing reads as empty rather than as a row of zeros. */
const countOrDash = (n: number) => (n > 0 ? formatNumber(n) : "–");

/** Table cell for a count: "–" in grey when there is none, like ER. */
function Count({ n }: { n: number }) {
  return n > 0 ? (
    <span className="font-medium">{formatNumber(n)}</span>
  ) : (
    <span className="text-muted-foreground">–</span>
  );
}
