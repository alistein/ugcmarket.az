"use client";

import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { MapPointIcon } from "@solar-icons/react/linear/map-point";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Avatar } from "@/components/dashboard/avatar";
import { Card } from "@/components/dashboard/card";
import {
  type ColumnDef,
  DataTable,
  type MobileRow,
  sortOptionsFrom,
  type TableSort,
} from "@/components/dashboard/data-table";
import { FilterBar, FilterSelect } from "@/components/dashboard/filter-bar";
import { FilterPills } from "@/components/dashboard/filter-pills";
import { formatDate, formatMoney, formatNumber } from "@/components/dashboard/format";
import { useT } from "@/components/dashboard/i18n";
import { PageHeader } from "@/components/dashboard/page-header";
import { SearchInput } from "@/components/dashboard/search-input";
import { SelectionBar } from "@/components/dashboard/selection-bar";
import { StatusPill } from "@/components/dashboard/status-pill";
import { Button } from "@/components/ui/button";
import { ApiClientError } from "@/lib/api-client";
import { useSheetHistory } from "@/lib/use-sheet-history";
import { useUrlState } from "@/lib/use-url-state";
import { cn } from "@/lib/utils";
import { BRAND_APPLICATION_STATUSES, type BrandApplicationStatus } from "@/schemas";
import {
  type BrandApplication,
  useBrandApplications,
  useMarkApplicationsSeen,
  useUpdateApplicationReview,
} from "../../hooks";
import { ApplicantSheet } from "./applicant-sheet";
import { applicantNumbers, BRAND_STATUS_TONE } from "./application-lib";
import { ResultDialog, type ResultChoice } from "./result-dialog";

const SORTS = ["followers", "bid", "date"] as const;
const PAGE_SIZE = 50;

/** Everything the screen is "in" lives in the URL: the status pill, search, filters, sort, page, the open row. */
const searchSchema = z.object({
  status: z.enum(BRAND_APPLICATION_STATUSES).optional().catch(undefined),
  q: z.string().optional().catch(undefined),
  campaign: z.string().optional().catch(undefined),
  city: z.string().optional().catch(undefined),
  sort: z.enum(SORTS).optional().catch(undefined),
  dir: z.enum(["asc", "desc"]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(1000).optional().catch(undefined),
  open: z.string().optional().catch(undefined),
});
type Search = z.infer<typeof searchSchema>;

type Row = BrandApplication & ReturnType<typeof applicantNumbers>;

/** /brand/applications: one inbox for every application to the brand's listings. */
export function ApplicationsPage() {
  const { t, lang } = useT();
  const tm = useTranslations("campaign.mine");
  const tt = useTranslations("taxonomy.cities");
  const te = useTranslations();
  const [search, set] = useUrlState(searchSchema);
  const list = useBrandApplications();
  const review = useUpdateApplicationReview();
  const markSeen = useMarkApplicationsSeen();
  const sheet = useSheetHistory();
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());

  const cityLabel = (v: string) => (tt.has(v as never) ? tt(v as never) : v);
  const all = useMemo<Row[] | undefined>(
    () => list.data?.map((a) => ({ ...a, ...applicantNumbers(a) })),
    [list.data],
  );

  const q = search.q?.trim().replace(/^@/, "").toLocaleLowerCase(lang) ?? "";
  const tests = useMemo(
    () => ({
      q: (a: Row) =>
        !q ||
        [a.creator?.display_name, a.creator?.handle, a.handle].some((v) =>
          v?.toLocaleLowerCase(lang).includes(q),
        ),
      campaign: (a: Row) => !search.campaign || a.campaign.id === search.campaign,
      city: (a: Row) => !search.city || a.creator?.city === search.city,
    }),
    [q, lang, search.campaign, search.city],
  );
  // The pills count what the other filters leave; each dropdown offers what the rest still allow.
  const matching = (skip?: keyof typeof tests) =>
    (all ?? []).filter((a) =>
      (Object.keys(tests) as (keyof typeof tests)[]).every((k) => k === skip || tests[k](a)),
    );
  const filtered = matching();
  const counts = Object.fromEntries(
    BRAND_APPLICATION_STATUSES.map((s) => [s, filtered.filter((a) => a.brand_status === s).length]),
  ) as Record<BrandApplicationStatus, number>;

  const sort: TableSort | null = search.sort ? { id: search.sort, dir: search.dir ?? "desc" } : null;
  const rows = useMemo(() => {
    if (!all) return undefined;
    const sign = sort?.dir === "asc" ? 1 : -1;
    const value = (a: Row) =>
      sort?.id === "followers"
        ? (a.followers ?? -1)
        : sort?.id === "bid"
          ? (a.bid_amount ?? -1)
          : a.created_at;
    return all
      .filter((a) => Object.values(tests).every((test) => test(a)))
      .filter((a) => !search.status || a.brand_status === search.status)
      .sort((a, b) => {
        const x = value(a);
        const y = value(b);
        return (x < y ? -1 : x > y ? 1 : 0) * sign || b.created_at.localeCompare(a.created_at);
      });
  }, [all, tests, search.status, sort?.id, sort?.dir]);

  const page = search.page ?? 1;
  const shown = rows?.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const hasBids = (all ?? []).some((a) => a.campaign.compensation_type === "bid");

  const listings = [...new Map(matching("campaign").map((a) => [a.campaign.id, a.campaign])).values()];
  const cities = [
    ...new Set(
      matching("city")
        .map((a) => a.creator?.city)
        .filter((c): c is string => !!c),
    ),
  ].sort((a, b) => cityLabel(a).localeCompare(cityLabel(b), lang));

  const columns = useMemo<ColumnDef<Row>[]>(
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
            {a.creator?.handle && (
              <span className="min-w-0 shrink truncate text-[13px] text-muted-foreground">
                @{a.creator.handle}
              </span>
            )}
          </span>
        ),
        meta: { width: "minmax(220px, 1.2fr)" },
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
        cell: ({ row }) => formatNumber(row.original.followers),
        meta: { width: "92px", align: "right", sortable: true },
      },
      {
        id: "avgViews",
        header: t("applications.col.avgViews"),
        cell: ({ row }) => formatNumber(row.original.avg_views),
        meta: { width: "96px", align: "right" },
      },
      {
        id: "city",
        header: t("applications.col.city"),
        cell: ({ row }) => (row.original.creator?.city ? cityLabel(row.original.creator.city) : "–"),
        meta: { width: "104px", className: "text-muted-foreground" },
      },
      ...(hasBids
        ? [
            {
              id: "bid",
              header: t("applications.col.bid"),
              cell: ({ row }) =>
                row.original.bid_amount !== null ? (
                  <span className="font-medium">{formatMoney(row.original.bid_amount)}</span>
                ) : (
                  "–"
                ),
              meta: { width: "84px", align: "right", sortable: true },
            } satisfies ColumnDef<Row>,
          ]
        : []),
      {
        id: "status",
        header: t("applications.col.status"),
        cell: ({ row }) => (
          <StatusPill tone={BRAND_STATUS_TONE[row.original.brand_status]}>
            {t(`applications.status.${row.original.brand_status}`)}
          </StatusPill>
        ),
        meta: { width: "156px" },
      },
      {
        id: "date",
        header: t("applications.col.date"),
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-muted-foreground">
            {formatDate(row.original.created_at, lang)}
          </span>
        ),
        meta: { width: "88px", align: "right", sortable: true },
      },
    ],
    // `tm` and `cityLabel` are stable per language.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, lang, hasBids],
  );

  const mobileRow = (a: Row): MobileRow => ({
    avatar: <Avatar name={a.creator?.display_name || "?"} src={a.creator?.avatar_url} size={40} />,
    title: (
      <span className={cn(!a.brand_seen_at && "font-semibold")}>
        {a.creator?.display_name || "–"}
        {!a.brand_seen_at && (
          <span
            role="img"
            aria-label={t("applications.unseen")}
            className="ml-1.5 inline-block size-1.5 rounded-full bg-destructive align-middle"
          />
        )}
      </span>
    ),
    subtitle: a.campaign.title ?? tm("untitled"),
    status: (
      <StatusPill size="sm" tone={BRAND_STATUS_TONE[a.brand_status]}>
        {t(`applications.status.${a.brand_status}`)}
      </StatusPill>
    ),
    meta: a.bid_amount !== null ? formatMoney(a.bid_amount) : formatNumber(a.followers),
  });

  // Filters and the status pill restart the paging; the sort keeps the page meaningless too.
  const refine = (p: Partial<Search>) => set({ ...p, page: undefined });
  const onSortChange = (s: TableSort) => refine({ sort: s.id as Search["sort"], dir: s.dir });
  const onError = (e: unknown) => {
    const key = e instanceof ApiClientError ? e.message : "errors.unknown";
    toast.error(te.has(key as never) ? te(key as never) : te("errors.unknown"));
  };

  // The open row: found in the whole list, so it stays open when a status change moves it out of the pill.
  const openIndex = search.open && rows ? rows.findIndex((a) => a.id === search.open) : -1;
  const opened = search.open ? all?.find((a) => a.id === search.open) : undefined;
  const go = (delta: number) => {
    const next = rows?.[openIndex + delta];
    if (next) set({ open: next.id });
  };

  // Opening an application marks it as seen, once per id (the answer updates the list).
  const sent = useRef(new Set<string>());
  const unseenId = opened && !opened.brand_seen_at ? opened.id : undefined;
  const { mutate: seen } = markSeen;
  useEffect(() => {
    if (!unseenId || sent.current.has(unseenId)) return;
    sent.current.add(unseenId);
    seen([unseenId]);
  }, [unseenId, seen]);

  const setStatus = (ids: string[], brand_status: BrandApplicationStatus) =>
    Promise.all(ids.map((id) => review.mutateAsync({ id, brand_status }))).catch(onError);
  const pickedIds = [...picked].filter((id) => all?.some((a) => a.id === id));
  // Declining tells each creator: the dialog asks for the reason first (D3, D4).
  const [declining, setDeclining] = useState(false);
  const declinePicked = (choice: ResultChoice) =>
    choice.result === "declined"
      ? Promise.all(
          pickedIds.map((id) =>
            review.mutateAsync({
              id,
              brand_status: "declined",
              decline_reason: choice.reason,
              decline_note: choice.note || null,
            }),
          ),
        )
          .then(() => setPicked(new Set()))
          .catch((e: unknown) => {
            onError(e);
            throw e;
          })
      : Promise.resolve();

  return (
    <>
      <PageHeader title={t("nav.applications")} count={all?.length} />

      {list.isError && (
        <p role="alert" className="m-0 text-destructive">
          {t("common.loadFailed")}
        </p>
      )}

      <FilterPills
        label={t("applications.col.status")}
        value={search.status ?? ""}
        onChange={(v) => refine({ status: (v || undefined) as BrandApplicationStatus | undefined })}
        pills={[
          { value: "", label: t("common.all"), count: filtered.length },
          ...BRAND_APPLICATION_STATUSES.map((s) => ({
            value: s,
            label: t(`applications.status.${s}`),
            count: counts[s],
          })),
        ]}
      />

      <FilterBar
        search={
          <SearchInput
            value={search.q ?? ""}
            label={t("applications.searchLabel")}
            onChange={(v) => refine({ q: v || undefined })}
          />
        }
        canClear={!!(search.campaign || search.city)}
        onClear={() => refine({ campaign: undefined, city: undefined })}
        sort={{ options: sortOptionsFrom(columns), value: sort, onChange: onSortChange }}
      >
        <FilterSelect
          name={t("applications.col.listing")}
          icon={<DocumentTextIcon />}
          value={search.campaign ?? ""}
          options={listings.map((c) => ({ value: c.id, label: c.title ?? tm("untitled") }))}
          onChange={(v) => refine({ campaign: v || undefined })}
        />
        <FilterSelect
          name={t("applications.col.city")}
          icon={<MapPointIcon />}
          value={search.city ?? ""}
          options={cities.map((v) => ({ value: v, label: cityLabel(v) }))}
          onChange={(v) => refine({ city: v || undefined })}
        />
      </FilterBar>

      <Card padding="table">
        <DataTable
          label={t("nav.applications")}
          columns={columns}
          data={shown}
          loading={list.isPending}
          minWidth={hasBids ? 1040 : 960}
          getRowId={(r) => r.id}
          sort={sort}
          onSortChange={onSortChange}
          onRowClick={(r) => {
            sheet.opened();
            set({ open: r.id }, { history: sheet.history });
          }}
          selectedId={search.open ?? null}
          selection={{ ids: picked, onChange: setPicked }}
          footer={{
            type: "pages",
            page,
            pageSize: PAGE_SIZE,
            total: rows?.length ?? 0,
            onPageChange: (p) => set({ page: p > 1 ? p : undefined }),
          }}
          mobileRow={mobileRow}
        />
      </Card>

      <SelectionBar count={pickedIds.length} onClear={() => setPicked(new Set())}>
        <Button variant="outline" size="dash" disabled={review.isPending} onClick={() => setDeclining(true)}>
          {t("applications.action.decline")}
        </Button>
        <Button
          size="dash"
          disabled={review.isPending}
          onClick={() => void setStatus(pickedIds, "shortlisted").then(() => setPicked(new Set()))}
        >
          {t("applications.action.shortlist")}
        </Button>
      </SelectionBar>

      <ResultDialog
        mode={declining ? "declined" : null}
        count={pickedIds.length}
        onClose={() => setDeclining(false)}
        onConfirm={declinePicked}
      />

      <ApplicantSheet
        id={search.open}
        application={opened}
        loading={list.isPending}
        position={openIndex >= 0 && rows ? { index: openIndex, total: rows.length } : undefined}
        onStep={go}
        onClose={() => sheet.close(() => set({ open: undefined }))}
      />
    </>
  );
}
