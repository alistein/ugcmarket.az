"use client";

import { AddCircleIcon } from "@solar-icons/react/linear/add-circle";
import { HashtagIcon } from "@solar-icons/react/linear/hashtag";
import { ShieldCheckIcon } from "@solar-icons/react/linear/shield-check";
import { WalletMoneyIcon } from "@solar-icons/react/linear/wallet-money";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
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
import { formatDate, formatNumber } from "@/components/dashboard/format";
import { useT } from "@/components/dashboard/i18n";
import { PageHeader } from "@/components/dashboard/page-header";
import { PhoneActionBar } from "@/components/dashboard/phone-action-bar";
import { SearchInput } from "@/components/dashboard/search-input";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { useIsPhone } from "@/lib/use-is-phone";
import { useSheetHistory } from "@/lib/use-sheet-history";
import { useUrlState } from "@/lib/use-url-state";
import { cn } from "@/lib/utils";
import { type MyCampaign, useMyCampaigns } from "../../hooks";
import {
  applicationsOf,
  PAY_KINDS,
  type PayKind,
  payKind,
  ROW_STATUSES,
  type RowStatus,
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
});
type Search = z.infer<typeof searchSchema>;

/** A translator for taxonomy keys that may be unknown (old rows): falls back to the raw value. */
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
          ? c.views_14d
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

  const columns = useMemo<ColumnDef<MyCampaign>[]>(
    () => [
      {
        id: "title",
        header: t("listings.col.listing"),
        cell: ({ row }) => row.original.title ?? tm("untitled"),
        meta: { width: "minmax(220px, 1fr)", className: "font-medium" },
      },
      {
        id: "status",
        header: t("listings.col.status"),
        cell: ({ row }) => <ListingStatusPill status={rowStatus(row.original)} />,
        meta: { width: "148px" },
      },
      {
        id: "pay",
        header: t("listings.col.pay"),
        cell: ({ row }) => (
          <span
            className={cn(
              "whitespace-nowrap tabular-nums",
              row.original.compensation_type === "money" ? "font-medium" : "text-muted-foreground",
            )}
          >
            {payLabel(row.original)}
          </span>
        ),
        meta: { width: "128px" },
      },
      {
        id: "applications",
        header: t("listings.col.applications"),
        cell: ({ row: { original: c } }) => (
          <span className="whitespace-nowrap">
            {c.new_applications > 0 && (
              <span className="mr-2 text-[13px] font-medium text-destructive">
                {t("listings.newCount", { n: c.new_applications })}
              </span>
            )}
            {formatNumber(applicationsOf(c))}
          </span>
        ),
        meta: { width: "136px", align: "right", sortable: true },
      },
      {
        id: "views",
        header: t("listings.col.views"),
        cell: ({ row }) => formatNumber(row.original.views_14d),
        meta: { width: "128px", align: "right", sortable: true, className: "text-muted-foreground" },
      },
      {
        id: "deadline",
        header: t("listings.col.deadline"),
        cell: ({ row }) => <DeadlineText listing={row.original} />,
        meta: { width: "112px", align: "right", sortable: true },
      },
      {
        id: "created",
        header: t("listings.col.created"),
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-muted-foreground">
            {formatDate(row.original.created_at, lang)}
          </span>
        ),
        meta: { width: "104px", align: "right", sortable: true },
      },
    ],
    // `payLabel` and `tm` are stable per language.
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

      {list.isError && (
        <p role="alert" className="m-0 text-destructive">
          {t("common.loadFailed")}
        </p>
      )}

      <FilterBar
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

      <Card padding="table">
        <DataTable
          label={t("nav.listings")}
          columns={columns}
          data={rows}
          loading={list.isPending}
          minWidth={860}
          getRowId={(r) => r.id}
          sort={sort}
          onSortChange={onSortChange}
          onRowClick={(r) => {
            sheet.opened();
            set({ open: r.id, tab: undefined }, { history: sheet.history });
          }}
          selectedId={search.open ?? null}
          mobileRow={mobileRow}
        />
      </Card>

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
