"use client";

import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { MapPointIcon } from "@solar-icons/react/linear/map-point";
import { NotesIcon } from "@solar-icons/react/bold/notes";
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
  Pager,
  sortOptionsFrom,
  type TableSort,
} from "@/components/dashboard/data-table";
import { FilterBar, FilterSelect } from "@/components/dashboard/filter-bar";
import { FilterPills } from "@/components/dashboard/filter-pills";
import { formatDate, formatMoney, formatNumber } from "@/components/dashboard/format";
import { useT } from "@/components/dashboard/i18n";
import { PageHeader } from "@/components/dashboard/page-header";
import { SearchInput } from "@/components/dashboard/search-input";
import { StatusPill } from "@/components/dashboard/status-pill";
import { ApiClientError } from "@/lib/api-client";
import { useChat } from "@/features/chat/chat-context";
import { UnreadBadge } from "@/features/chat/components/unread-badge";
import { useIsPhone } from "@/lib/use-is-phone";
import { useSheetHistory } from "@/lib/use-sheet-history";
import { useUrlState } from "@/lib/use-url-state";
import { cn } from "@/lib/utils";
import { type ApplicationResult, BRAND_APPLICATION_STATUSES } from "@/schemas";
import {
  type BrandApplication,
  useBrandApplications,
  useCanDecide,
  useMarkApplicationsSeen,
  useUpdateApplicationReview,
} from "../../hooks";
import { ApplicantList, type ApplicantRow, VideoMark } from "./applicant-list";
import { ApplicantSheet } from "./applicant-sheet";
import { applicantNumbers, BRAND_STATUS_TONE, showsStatus } from "./application-lib";
import { HiddenApplicant } from "./hidden-applicant";
import { ResultDialog, type ResultChoice } from "./result-dialog";
import { type ShortlistChoice, ShortlistDialog } from "./shortlist-dialog";

const SORTS = ["followers", "bid", "date"] as const;
const PAGE_SIZE = 20;

/**
 * Two tabs next to the statuses that cut across them (founders, 2026-12-24): the team wrote a note, and the
 * creator shared their post.
 */
const EXTRA_TABS = ["noted", "posted"] as const;
const TABS = [...BRAND_APPLICATION_STATUSES, ...EXTRA_TABS] as const;
type Tab = (typeof TABS)[number];
const inTab = (a: BrandApplication, tab: Tab) =>
  tab === "noted" ? !!a.brand_note : tab === "posted" ? !!a.posts?.[0] : a.brand_status === tab;

/** Everything the screen is "in" lives in the URL: the status pill, search, filters, sort, page, the open row. */
const searchSchema = z.object({
  status: z.enum(TABS).optional().catch(undefined),
  q: z.string().optional().catch(undefined),
  campaign: z.string().optional().catch(undefined),
  city: z.string().optional().catch(undefined),
  sort: z.enum(SORTS).optional().catch(undefined),
  dir: z.enum(["asc", "desc"]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(1000).optional().catch(undefined),
  open: z.string().optional().catch(undefined),
  /** The open applicant's chat or posts tab (chat-provider.tsx reads and sets it); belongs to `open`. */
  tab: z.enum(["chat", "videos"]).optional().catch(undefined),
});
type Search = z.infer<typeof searchSchema>;

type Row = ApplicantRow;

/**
 * /brand/applications: one inbox for every application to the brand's listings. Desktop: a list of tall
 * rows with the creator's numbers, message and the decisions on each (`ApplicantList`). Phones: the
 * compact rows of the table; the decisions are in the sheet.
 */
export function ApplicationsPage() {
  const { t, lang } = useT();
  const tm = useTranslations("campaign.mine");
  const tt = useTranslations("taxonomy.cities");
  const te = useTranslations();
  const [search, set] = useUrlState(searchSchema);
  const list = useBrandApplications();
  const review = useUpdateApplicationReview();
  const canDecide = useCanDecide();
  const markSeen = useMarkApplicationsSeen();
  const sheet = useSheetHistory();
  const phone = useIsPhone();
  const chat = useChat()?.sheet;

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
    TABS.map((tab) => [tab, filtered.filter((a) => inTab(a, tab)).length]),
  ) as Record<Tab, number>;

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
      .filter((a) => !search.status || inTab(a, search.status))
      .sort((a, b) => {
        const x = value(a);
        const y = value(b);
        return (
          // Whoever can still be opened first, whatever the sort: the rest are blurred rows.
          Number(!!a.hidden) - Number(!!b.hidden) ||
          (x < y ? -1 : x > y ? 1 : 0) * sign ||
          b.created_at.localeCompare(a.created_at)
        );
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
            {a.posts?.[0] && <VideoMark seen={!!a.posts[0].seen_by_brand_at} />}
          </span>
        ),
        meta: { width: "minmax(220px, 1.2fr)" },
      },
      {
        id: "followers",
        header: t("applications.col.followers"),
        cell: ({ row }) => formatNumber(row.original.followers),
        meta: { width: "92px", align: "right", sortable: true },
      },
      {
        id: "city",
        header: t("applications.col.city"),
        cell: ({ row }) => (row.original.creator?.city ? cityLabel(row.original.creator.city) : "–"),
        meta: { width: "104px", className: "text-muted-foreground" },
      },
      {
        id: "listing",
        header: t("applications.col.listing"),
        cell: ({ row }) => row.original.campaign.title ?? tm("untitled"),
        meta: { width: "minmax(160px, 1fr)", className: "text-muted-foreground" },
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
    locked: a.hidden && (
      <HiddenApplicant application={a} reason={a.hidden} withListing className="px-3 py-3" />
    ),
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
      <span className="inline-flex items-center gap-1.5">
        {chat && <UnreadBadge count={chat.unread(a.id)} />}
        {a.posts?.[0] && <VideoMark seen={!!a.posts[0].seen_by_brand_at} />}
        {showsStatus(a) && (
          <StatusPill size="sm" tone={BRAND_STATUS_TONE[a.brand_status]}>
            {t(`applications.status.${a.brand_status}`)}
          </StatusPill>
        )}
      </span>
    ),
    meta: (
      <span className="inline-flex items-center gap-1.5">
        {a.brand_note && (
          <NotesIcon
            role="img"
            aria-label={t("applications.hasNote")}
            className="size-4 shrink-0 text-sky-ink"
          />
        )}
        {a.bid_amount !== null ? formatMoney(a.bid_amount) : formatNumber(a.followers)}
      </span>
    ),
  });

  // Filters and the status pill restart the paging; the sort keeps the page meaningless too.
  const refine = (p: Partial<Search>) => set({ ...p, page: undefined });
  const onSortChange = (s: TableSort) => refine({ sort: s.id as Search["sort"], dir: s.dir });
  const onError = (e: unknown) => {
    const key = e instanceof ApiClientError ? e.message : "errors.unknown";
    toast.error(te.has(key as never) ? te(key as never) : te("errors.unknown"));
  };

  // The open row: found in the whole list, so it stays open when a status change moves it out of the pill.
  // One the brand no longer sees does not open, also from an old link.
  const found = search.open ? all?.find((a) => a.id === search.open) : undefined;
  const opened = found?.hidden ? undefined : found;
  const openable = rows?.filter((a) => !a.hidden);
  const openIndex = opened && openable ? openable.findIndex((a) => a.id === opened.id) : -1;
  const go = (delta: number) => {
    const next = openable?.[openIndex + delta];
    if (next) set({ open: next.id, tab: undefined });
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

  const open = (a: Row) => {
    sheet.opened();
    set({ open: a.id, tab: undefined }, { history: sheet.history });
  };
  // Keeping a creator for later: the dialog asks whether to add a note.
  const [keeping, setKeeping] = useState<string | null>(null);
  const keep = (a: BrandApplication, choice: ShortlistChoice) => {
    const added = a.brand_status !== "shortlisted";
    if (choice.shortlisted && !added && choice.note === a.brand_note) return Promise.resolve();
    return review
      .mutateAsync({
        id: a.id,
        ...((added || !choice.shortlisted) && { brand_status: choice.shortlisted ? "shortlisted" : "new" }),
        ...(choice.shortlisted && choice.note !== a.brand_note && { brand_note: choice.note }),
      })
      .then(() => {
        toast.success(
          t(
            !choice.shortlisted
              ? "applications.shortlistRemoved"
              : added
                ? "applications.shortlistAdded"
                : "applications.noteSaved",
          ),
        );
      })
      .catch((e: unknown) => {
        onError(e);
        throw e;
      });
  };
  // Accepting and declining tell the creator: the dialog asks first (D3, D4), also from a row's buttons.
  const [result, setResult] = useState<{ id: string; mode: ApplicationResult } | null>(null);
  const confirmResult = (choice: ResultChoice) =>
    result
      ? review
          .mutateAsync({
            id: result.id,
            brand_status: choice.result,
            ...(choice.result === "declined" && {
              decline_reason: choice.reason,
              decline_note: choice.note || null,
            }),
          })
          .then(() => {
            toast.success(t("applications.result.sent"));
          })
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

      {!canDecide && !!all?.length && (
        <p className="m-0 text-muted-foreground">{t("applications.notApproved")}</p>
      )}

      <FilterPills
        label={t("applications.col.status")}
        value={search.status ?? ""}
        onChange={(v) => refine({ status: (v || undefined) as Tab | undefined })}
        pills={[
          { value: "", label: t("common.all"), count: filtered.length },
          // The shortlist is always there (founders, 2026-12-24). Nothing sets "contacted" any more
          // (founders, 2026-12-18): its tab shows only while a brand still has applications left in it.
          ...BRAND_APPLICATION_STATUSES.filter(
            (s) =>
              s !== "contacted" ||
              search.status === s ||
              // Of all applications, not of the filtered ones: a search must not make a tab come and go.
              (all ?? []).some((x) => x.brand_status === s),
          ).map((s) => ({
            value: s,
            label: t(`applications.status.${s}`),
            count: counts[s],
          })),
          ...EXTRA_TABS.map((s) => ({ value: s, label: t(`applications.tab.${s}`), count: counts[s] })),
        ]}
      />

      <div className="flex items-start gap-3">
        <FilterBar
          className="min-w-0 flex-1"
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
          {/* Desktop has no table header to sort by: the sort is the last dropdown of the group, newest
              first unless chosen. Phones sort from the filter sheet (`sort` above). */}
          {!phone && (
            <FilterSelect
              name={t("common.sort")}
              allLabel={t("applications.col.date")}
              value={search.sort ?? ""}
              options={(["followers", "bid"] as const)
                .filter((v) => v !== "bid" || hasBids)
                .map((v) => ({ value: v, label: t(`applications.col.${v}`) }))}
              onChange={(v) => refine({ sort: (v || undefined) as Search["sort"], dir: undefined })}
            />
          )}
        </FilterBar>
      </div>

      {phone ? (
        <Card padding="table">
          <DataTable
            label={t("nav.applications")}
            columns={columns}
            data={shown}
            loading={list.isPending}
            getRowId={(r) => r.id}
            sort={sort}
            onSortChange={onSortChange}
            onRowClick={open}
            selectedId={search.open ?? null}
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
      ) : (
        <Card padding="none" className="gap-0 overflow-hidden">
          <ApplicantList
            rows={shown}
            loading={list.isPending}
            selectedId={search.open}
            busy={review.isPending}
            canDecide={canDecide}
            onOpen={open}
            onResult={(a, mode) => setResult({ id: a.id, mode })}
            onShortlist={(a) => setKeeping(a.id)}
          />
          {rows && rows.length > PAGE_SIZE && (
            <div className="border-t border-border/70 px-6 py-2">
              <Pager
                page={page}
                pageSize={PAGE_SIZE}
                total={rows.length}
                onPageChange={(p) => set({ page: p > 1 ? p : undefined })}
              />
            </div>
          )}
        </Card>
      )}

      <ShortlistDialog
        application={keeping ? all?.find((a) => a.id === keeping) : undefined}
        onClose={() => setKeeping(null)}
        onConfirm={keep}
      />

      <ResultDialog
        mode={result?.mode ?? null}
        listing={all?.find((a) => a.id === result?.id)?.campaign.title}
        onClose={() => setResult(null)}
        onConfirm={confirmResult}
      />

      <ApplicantSheet
        id={found?.hidden ? undefined : search.open}
        application={opened}
        loading={list.isPending}
        position={openIndex >= 0 && openable ? { index: openIndex, total: openable.length } : undefined}
        onStep={go}
        onClose={() => sheet.close(() => set({ open: undefined, tab: undefined }))}
      />
    </>
  );
}
