"use client";

import { ChatRoundLineIcon } from "@solar-icons/react/linear/chat-round-line";
import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { EyeIcon } from "@solar-icons/react/linear/eye";
import { MapPointIcon } from "@solar-icons/react/linear/map-point";
import { TagPriceIcon } from "@solar-icons/react/linear/tag-price";
import { UsersGroupRoundedIcon } from "@solar-icons/react/linear/users-group-rounded";
import { useState, useSyncExternalStore } from "react";
import { Avatar } from "@/components/dashboard/avatar";
import { Card } from "@/components/dashboard/card";
import { DotBars, DotSparkline, LineChart } from "@/components/dashboard/charts";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { DataTable, type ColumnDef, type TableSort } from "@/components/dashboard/data-table";
import { DetailSheet, SheetSection } from "@/components/dashboard/detail-sheet";
import { FilterBar, FilterSelect } from "@/components/dashboard/filter-bar";
import { FilterPills } from "@/components/dashboard/filter-pills";
import { formatDate, formatMoney, formatNumber } from "@/components/dashboard/format";
import { Meter } from "@/components/dashboard/meter";
import { PageHeader } from "@/components/dashboard/page-header";
import { SearchInput } from "@/components/dashboard/search-input";
import { SegmentedControl } from "@/components/dashboard/segmented-control";
import { SelectionBar } from "@/components/dashboard/selection-bar";
import { SheetBody, SheetNumber } from "@/components/dashboard/sheet-parts";
import { IconTile, StatCard } from "@/components/dashboard/stat-card";
import { StatusPill, statusTone } from "@/components/dashboard/status-pill";
import { UnderlineTabs } from "@/components/dashboard/underline-tabs";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Row = {
  id: string;
  title: string;
  status: "published" | "pending_review" | "draft" | "rejected" | "paused";
  pay: number | null;
  applications: number;
  views: number;
  deadline: string;
};

const STATUS: Record<Row["status"], string> = {
  published: "Published",
  pending_review: "In review",
  draft: "Draft",
  rejected: "Rejected",
  paused: "Paused",
};

const ROWS: Row[] = [
  {
    id: "1",
    title: "Yay kolleksiyası üçün Reels",
    status: "published",
    pay: 350,
    applications: 24,
    views: 1840,
    deadline: "2026-12-19",
  },
  {
    id: "2",
    title: "Yeni filialın açılışı: Stories seriyası",
    status: "published",
    pay: 200,
    applications: 9,
    views: 760,
    deadline: "2026-12-11",
  },
  {
    id: "3",
    title: "Qış endirimləri haqqında icmal videosu",
    status: "pending_review",
    pay: null,
    applications: 0,
    views: 0,
    deadline: "2026-12-28",
  },
  {
    id: "4",
    title: "Məhsul qutusunun açılışı",
    status: "draft",
    pay: 120,
    applications: 0,
    views: 0,
    deadline: "2027-01-05",
  },
  {
    id: "5",
    title: "Restoran menyusu: bir günlük çəkiliş",
    status: "rejected",
    pay: 500,
    applications: 0,
    views: 0,
    deadline: "2026-12-30",
  },
  {
    id: "6",
    title: "İdman zalı üçün abunə kampaniyası",
    status: "paused",
    pay: 280,
    applications: 31,
    views: 2410,
    deadline: "2026-12-15",
  },
];

const WEEKS = [3, 5, 4, 8, 7, 11, 9, 14, 13, 18, 16, 24];

const columns: ColumnDef<Row>[] = [
  {
    id: "title",
    header: "Listing",
    meta: { width: "minmax(240px, 1fr)" },
    cell: ({ row }) => <span className="truncate font-medium">{row.original.title}</span>,
  },
  {
    id: "status",
    header: "Status",
    meta: { width: "120px" },
    cell: ({ row }) => (
      <StatusPill tone={statusTone[row.original.status] ?? "secondary"} size="sm">
        {STATUS[row.original.status]}
      </StatusPill>
    ),
  },
  {
    id: "pay",
    header: "Pay",
    meta: { width: "90px", align: "right", sortable: true },
    cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.pay)}</span>,
  },
  {
    id: "applications",
    header: "Applications",
    meta: { width: "120px", align: "right", sortable: true },
    cell: ({ row }) => <span className="tabular-nums">{formatNumber(row.original.applications)}</span>,
  },
  {
    id: "views",
    header: "Views",
    meta: { width: "90px", align: "right", sortable: true },
    cell: ({ row }) => <span className="tabular-nums">{formatNumber(row.original.views)}</span>,
  },
  {
    id: "deadline",
    header: "Deadline",
    meta: { width: "100px", align: "right", sortable: true },
    cell: ({ row }) => (
      <span className="text-muted-foreground tabular-nums">{formatDate(row.original.deadline, "en")}</span>
    ),
  },
];

/**
 * Every brand dashboard component (ported from the admin panel) on the dashboard canvas. Sample data only.
 * The `.dashboard` wrapper applies the admin look here; sheets and dialogs open in a portal and get it
 * from <html data-dashboard>, which only DashboardShell sets, so on /ui-kit they use the main shadows.
 * /ui-kit/dashboard shows the same content inside the real shell (`bare`).
 */
export function DashboardKit({ bare = false }: { bare?: boolean }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [pay, setPay] = useState("");
  const [pill, setPill] = useState<"all" | "new" | "shortlisted" | "declined">("all");
  const [period, setPeriod] = useState<"7d" | "30d" | "90d">("30d");
  const [tab, setTab] = useState<"general" | "applications">("general");
  const [sort, setSort] = useState<TableSort | null>({ id: "applications", dir: "desc" });
  const [page, setPage] = useState(1);
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);

  const rows = ROWS.filter(
    (r) =>
      (!q || r.title.toLowerCase().includes(q.toLowerCase())) &&
      (!status || r.status === status) &&
      (!pay || (pay === "paid" ? r.pay !== null : r.pay === null)),
  ).sort((a, b) => {
    if (!sort) return 0;
    const key = sort.id as "pay" | "applications" | "views" | "deadline";
    const av = a[key] ?? 0;
    const bv = b[key] ?? 0;
    return (av < bv ? -1 : av > bv ? 1 : 0) * (sort.dir === "asc" ? 1 : -1);
  });
  const current = ROWS.find((r) => r.id === open);
  // Dates are formatted against today, which Next will not prerender: the table shows its skeleton on the
  // server and the rows in the browser (which also demos the skeleton to content fade).
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  return (
    <div
      className={cn(
        "flex flex-col gap-5 max-md:gap-4",
        // On /ui-kit it is a panel on the main page; inside DashboardShell (`bare`) the shell is the canvas.
        !bare && "dashboard rounded-[28px] bg-canvas p-8 text-foreground max-md:p-4",
      )}
    >
      <PageHeader title="Listings" count={ROWS.length}>
        <SegmentedControl
          label="Period"
          value={period}
          onChange={setPeriod}
          segments={[
            { value: "7d", label: "7 days" },
            { value: "30d", label: "30 days" },
            { value: "90d", label: "90 days" },
          ]}
        />
        <Button size="dash">New listing</Button>
      </PageHeader>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-5 max-md:grid-cols-2 max-md:gap-3">
        <StatCard
          icon={<DocumentTextIcon />}
          tint="mint"
          label="Open listings"
          value={4}
          countUp
          chart={
            <DotSparkline
              data={WEEKS.map((w) => Math.ceil(w / 6))}
              color="var(--mint-ink)"
              fill
              className="max-md:hidden"
            />
          }
        />
        <StatCard
          icon={<ChatRoundLineIcon />}
          tint="rose"
          label="Applications"
          value={1264}
          countUp
          chart={<DotSparkline data={WEEKS} color="var(--rose-ink)" fill className="max-md:hidden" />}
        />
        <StatCard icon={<UsersGroupRoundedIcon />} tint="sun" label="New applications" value={12} countUp />
        <StatCard icon={<EyeIcon />} tint="sky" label="Views, 14 days" value={5010} countUp />
      </div>

      <div className="flex flex-wrap gap-5 max-md:gap-4">
        <Card title="Open listings" className="flex-[2_1_420px]">
          <div className="flex flex-col gap-3">
            {ROWS.filter((r) => r.status === "published" || r.status === "paused").map((r) => (
              <div
                key={r.id}
                className="grid grid-cols-[minmax(150px,260px)_1fr_auto] items-center gap-4 max-md:grid-cols-[1fr_auto]"
              >
                <span className="truncate font-medium">{r.title}</span>
                <DotBars value={r.applications} max={30} fill className="max-md:order-3 max-md:col-span-2" />
                <span className="text-muted-foreground tabular-nums">{r.applications} / 30</span>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Applications per week" className="flex-[1_1_300px]">
          <LineChart data={WEEKS} color="var(--rose-ink)" height={96} />
          <div className="mt-4 flex items-center gap-3">
            <IconTile tint="grey">
              <TagPriceIcon />
            </IconTile>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className="text-xs text-muted-foreground">Budget used</span>
              <Meter value={64} max={100} label="64 / 100" />
            </div>
          </div>
        </Card>
      </div>

      <FilterPills
        label="Application status"
        value={pill}
        onChange={setPill}
        pills={[
          { value: "all", label: "All", count: 64 },
          { value: "new", label: "New", count: 12 },
          { value: "shortlisted", label: "Shortlisted", count: 9 },
          { value: "declined", label: "Declined", count: 43 },
        ]}
      />

      <FilterBar
        search={<SearchInput value={q} onChange={setQ} />}
        canClear={!!(q || status || pay)}
        onClear={() => {
          setQ("");
          setStatus("");
          setPay("");
        }}
        activeCount={[status, pay].filter(Boolean).length}
      >
        <FilterSelect
          name="Status"
          icon={<DocumentTextIcon />}
          value={status}
          onChange={setStatus}
          options={Object.entries(STATUS).map(([value, label]) => ({ value, label }))}
        />
        <FilterSelect
          name="Pay"
          icon={<TagPriceIcon />}
          value={pay}
          onChange={setPay}
          options={[
            { value: "paid", label: "Paid" },
            { value: "bid", label: "Creator's offer" },
          ]}
        />
      </FilterBar>

      <Card padding="table">
        <DataTable
          label="Listings"
          columns={columns}
          data={mounted ? rows : undefined}
          loading={!mounted}
          skeletonRows={6}
          getRowId={(r) => r.id}
          minWidth={820}
          sort={sort}
          onSortChange={setSort}
          onRowClick={(r) => setOpen(r.id)}
          selectedId={open ?? undefined}
          selection={{ ids: ticked, onChange: setTicked }}
          footer={{ type: "pages", page, pageSize: 25, total: 340, onPageChange: setPage }}
          mobileRow={(r) => ({
            title: r.title,
            subtitle: formatDate(r.deadline, "en"),
            status: (
              <StatusPill tone={statusTone[r.status] ?? "secondary"} size="sm">
                {STATUS[r.status]}
              </StatusPill>
            ),
            meta: formatNumber(r.applications),
          })}
        />
      </Card>

      {/* Under a card title (Əsas → Gözləyənlər): padding none + px-6, the band starts below the title. */}
      <Card padding="none" title="With a title" className="px-6 pt-5 pb-1 max-md:px-4 max-md:pt-4">
        <DataTable
          label="Listings (titled)"
          columns={columns}
          data={mounted ? rows.slice(0, 4) : undefined}
          loading={!mounted}
          skeletonRows={4}
          getRowId={(r) => r.id}
          minWidth={820}
          onRowClick={(r) => setOpen(r.id)}
        />
      </Card>

      <SelectionBar count={ticked.size} onClear={() => setTicked(new Set())}>
        <Button size="sm" variant="outline" onClick={() => setConfirm(true)}>
          Archive
        </Button>
      </SelectionBar>

      <DetailSheet
        open={!!current}
        onClose={() => setOpen(null)}
        title={current?.title ?? ""}
        meta={
          current && (
            <>
              <StatusPill tone={statusTone[current.status] ?? "secondary"}>
                {STATUS[current.status]}
              </StatusPill>
              <span className="text-muted-foreground">{formatDate(current.deadline, "en")}</span>
            </>
          )
        }
        actions={
          <>
            <Button size="dash" variant="outline">
              Edit
            </Button>
            <Button size="dash">Pause</Button>
          </>
        }
        moreActions={[
          { label: "Duplicate", onClick: () => {} },
          { label: "Close", onClick: () => setConfirm(true), destructive: true },
        ]}
      >
        {current && (
          <SheetBody>
            <div className="grid grid-cols-3 gap-4">
              <SheetNumber value={formatNumber(current.applications)} label="Applications" />
              <SheetNumber value={formatNumber(current.views)} label="Views" />
              <SheetNumber value={formatMoney(current.pay)} label="Pay" />
            </div>
            <UnderlineTabs
              label="Section"
              value={tab}
              onChange={setTab}
              items={[
                { value: "general", label: "General" },
                { value: "applications", label: "Applications", count: current.applications },
              ]}
            />
            <SheetSection title="Applicants">
              {["Aysel Məmmədova", "Rəşad Quliyev", "Nigar Əliyeva"].map((n) => (
                <div key={n} className="flex items-center gap-2.5 py-1.5">
                  <Avatar name={n} size={32} />
                  <span className="min-w-0 flex-1 truncate font-medium">{n}</span>
                  <span className="inline-flex items-center gap-1 text-muted-foreground">
                    <MapPointIcon className="size-4" /> Bakı
                  </span>
                </div>
              ))}
            </SheetSection>
          </SheetBody>
        )}
      </DetailSheet>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Close this listing?"
        confirmLabel="Close"
        destructive
        onConfirm={() => setConfirm(false)}
      />
    </div>
  );
}
