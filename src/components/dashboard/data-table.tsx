"use client";

import { useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { AltArrowLeftIcon } from "@solar-icons/react/linear/alt-arrow-left";
import { AltArrowRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { ArrowDownIcon } from "@solar-icons/react/linear/arrow-down";
import { ArrowUpIcon } from "@solar-icons/react/linear/arrow-up";
import { SortVerticalIcon } from "@solar-icons/react/linear/sort-vertical";
import type { FilterOption } from "./filter-bar";
import { Checkbox } from "./checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "./i18n";
import { formatNumber } from "./format";
import { useIsPhone } from "@/lib/use-is-phone";
import { cn } from "@/lib/utils";
export type SortDir = "asc" | "desc";

export type ColumnMeta = {
  /** CSS grid track, e.g. "minmax(200px, 1fr)" or "84px". Default "minmax(0, 1fr)". */
  width?: string;
  /** Right-align numbers and dates, or centre them (header and cells). */
  align?: "left" | "center" | "right";
  /** Shows the sort button in the header; the sort key sent to the API is the column id. */
  sortable?: boolean;
  /** Extra classes for the cells of this column. */
  className?: string;
  /** A small control after the header (sort button), e.g. an `<InfoPopover>` explaining the column. */
  info?: ReactNode;
  /** Shades the whole column, header to last row, to make it the one to read first (Elanlar: Müraciətlər). */
  highlight?: boolean;
};

/**
 * One column. Same shape as the admin panel's TanStack Table columns (`id`, `header`, `meta`,
 * `cell: ({ row }) => row.original...`), so column files port over unchanged. The admin uses the library
 * only to map rows to cells; here that is a plain loop, because the library reads the clock while
 * rendering in development, which Next's Cache Components reject during prerender.
 */
export type ColumnDef<T> = {
  id: string;
  /** Plain text (also the label of the phone sort list), or a node for an icon-only header. */
  header: string | (() => ReactNode);
  meta?: ColumnMeta;
  cell: (ctx: { row: { id: string; original: T } }) => ReactNode;
};

export type TableSort = { id: string; dir: SortDir };

export type TableFooter =
  | { type: "loadMore"; hasMore: boolean; loading?: boolean; onLoadMore: () => void }
  | { type: "pages"; page: number; pageSize: number; total: number; onPageChange: (page: number) => void };

/**
 * One row of the phone list (below 768px), built from the row data. Layout, left to right:
 * avatar · title over subtitle (both truncate) · status over meta (right-aligned) · chevron when clickable.
 */
export type MobileRow = {
  /** `<Avatar size={40} …/>` (person or brand). Leave out for rows without one (Activity). */
  avatar?: ReactNode;
  /** The name: plain text, truncates. */
  title: ReactNode;
  /** One muted line under it: handle, brand, city · category. */
  subtitle?: ReactNode;
  /** Usually a `<StatusPill size="sm">`. */
  status?: ReactNode;
  /** One value on the right (count, date, money): 13px, tabular. Under the status when both are given. */
  meta?: ReactNode;
  /** Paints `meta` red (overdue, failed, blocked). */
  danger?: boolean;
  /** Drawn instead of everything above, across the whole row: a row that cannot be opened. */
  locked?: ReactNode;
};

export type DataTableProps<T> = {
  /** Plain ColumnDef objects; set `id` on every column. */
  columns: ColumnDef<T>[];
  data: T[] | undefined;
  getRowId: (row: T) => string;
  /** Accessible table name. */
  label: string;
  loading?: boolean;
  /**
   * New rows are loading while the old ones stay (search, filter, sort, page; the query's
   * `isPlaceholderData`): rows dim and a thin bar runs under the header, both after 150ms.
   */
  refreshing?: boolean;
  skeletonRows?: number;
  /** Below this width the table scrolls sideways inside the card. */
  minWidth?: number;
  /** Roomy rows for cells with two or more lines (Elanlar): at least 72px tall, growing with their content, 24px between columns. */
  tall?: boolean;
  /** Server-side sort, owned by the URL. Clicking: new column → desc, same column → flips. */
  sort?: TableSort | null;
  onSortChange?: (sort: TableSort) => void;
  /** Row click / Enter / Space. Usually sets `?open=` in the URL to open the DetailSheet. */
  onRowClick?: (row: T) => void;
  /** Highlights the row whose sheet is open. */
  selectedId?: string | null;
  footer?: TableFooter;
  /**
   * Row checkboxes (first column). The page owns the set of selected row ids (short-lived UI state) and
   * shows a SelectionBar with its bulk actions. The header checkbox selects or clears the rows shown.
   */
  selection?: { ids: ReadonlySet<string>; onChange: (ids: Set<string>) => void };
  /** Shown when there are no rows. Default: "Heç nə tapılmadı". No paragraphs (design rules). */
  empty?: ReactNode;
  /**
   * Phones (below 768px): stacked 56-64px rows instead of the table, no header, no sideways scroll.
   * Without it phones keep the sideways-scrolling table. Sorting then lives in the FilterBar `sort` prop
   * (`sortOptionsFrom(columns)`). Clicks, `selectedId`, `footer` and the first-load fade work the same.
   *
   *   mobileRow={(r) => ({ avatar: <Avatar name={r.name} src={r.avatar_url} size={40} />, title: r.name,
   *     subtitle: `@${r.handle}`, status: <StatusPill size="sm" tone={…}>…</StatusPill>, meta: formatNumber(r.followers) })}
   */
  mobileRow?: (row: T) => MobileRow;
};

/**
 * The sortable columns of a column list as options for `FilterBar sort` (phones): `id` + the header text.
 * Headers must be strings (they are in every screen); a column with a non-string header is skipped.
 */
export function sortOptionsFrom<T>(columns: ColumnDef<T>[]): FilterOption[] {
  return columns.flatMap((c) =>
    c.meta?.sortable && c.id && typeof c.header === "string" ? [{ value: c.id, label: c.header }] : [],
  );
}

const EMPTY: never[] = [];

/**
 * Dashboard table (founders, 2026-12-18): the header is a soft band, rows are 48px with a hairline between
 * them. Must sit in a Card with 24px side padding (padding "table", or "none" + px-6 under a title): the
 * table runs to the card's edges and the cells take the card's padding, so text lines up with the title.
 */
export function DataTable<T>({
  columns,
  data,
  getRowId,
  label,
  loading = false,
  refreshing = false,
  skeletonRows = 8,
  minWidth = 640,
  tall = false,
  sort,
  onSortChange,
  onRowClick,
  selectedId,
  footer,
  selection: selectionProp,
  empty,
  mobileRow,
}: DataTableProps<T>) {
  const { t } = useT();
  const phone = useIsPhone();
  // No checkboxes on phones (and SelectionBar renders nothing there).
  const selection = phone ? undefined : selectionProp;
  const grid: CSSProperties = {
    gridTemplateColumns: [
      ...(selection ? ["16px"] : []),
      ...columns.map((c) => c.meta?.width ?? "minmax(0, 1fr)"),
    ].join(" "),
  };
  const rows = (data ?? EMPTY).map((original: T) => ({ id: getRowId(original), original }));
  const picked = selection ? rows.filter((r) => selection.ids.has(r.id)).length : 0;
  const toggleAll = (on: boolean) => {
    if (!selection) return;
    const next = new Set(selection.ids);
    for (const r of rows) {
      if (on) next.add(r.id);
      else next.delete(r.id);
    }
    selection.onChange(next);
  };
  const toggle = (id: string, on: boolean) => {
    if (!selection) return;
    const next = new Set(selection.ids);
    if (on) next.add(id);
    else next.delete(id);
    selection.onChange(next);
  };
  const showSkeleton = loading && rows.length === 0;
  // First-load fade (globals.css `content-in`): only when this table mounted on a skeleton, and only once.
  // The class is sticky on a rowgroup that never re-mounts, so sort, filter, page and refetch (lists use
  // keepPreviousData) never replay it, and a route opened from cache shows its rows without a fade.
  const [reveal, setReveal] = useState<"off" | "waiting" | "on">(showSkeleton ? "waiting" : "off");
  if (reveal === "waiting" && !showSkeleton) setReveal("on");

  const onKey = (e: KeyboardEvent<HTMLDivElement>, row: T) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onRowClick?.(row);
    }
  };

  const footerEl = (
    <>
      {footer?.type === "loadMore" && footer.hasMore && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            disabled={footer.loading}
            onClick={footer.onLoadMore}
            className="h-9 press px-3 text-[13px] font-medium text-muted-foreground hover:text-foreground disabled:opacity-50 max-md:h-11 max-md:text-sm"
          >
            {footer.loading ? t("common.loading") : t("common.loadMore")}
          </button>
        </div>
      )}

      {footer?.type === "pages" && footer.total > footer.pageSize && <Pager {...footer} />}
    </>
  );

  if (phone && mobileRow) {
    return (
      <div className="flex min-w-0 flex-col">
        <div aria-hidden="true" data-busy={refreshing || undefined} className="table-progress mt-0" />
        <div
          role="list"
          aria-label={label}
          aria-busy={loading || refreshing || undefined}
          data-busy={refreshing || undefined}
          className={cn("table-busy -mx-3", reveal === "on" && "content-in")}
        >
          {showSkeleton &&
            Array.from({ length: skeletonRows }, (_, i) => (
              <div key={i} role="listitem" aria-hidden="true" className={cn(phoneItem, phoneRow)}>
                <Skeleton className="size-10 shrink-0 rounded-full" />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <Skeleton className="h-3.5 w-1/2 rounded-full" />
                  <Skeleton className="h-3 w-1/3 rounded-full" />
                </div>
                <Skeleton className="h-[22px] w-16 shrink-0 rounded-full" />
              </div>
            ))}

          {!loading && rows.length === 0 && (
            <div role="listitem" className="flex h-14 items-center px-3 text-muted-foreground">
              {empty ?? t("common.noResults")}
            </div>
          )}

          {rows.map((row) => {
            const m = mobileRow(row.original);
            if (m.locked)
              return (
                <div key={row.id} role="listitem" className={phoneItem}>
                  {m.locked}
                </div>
              );
            const selected = selectedId != null && row.id === selectedId;
            const inner = (
              <>
                {m.avatar}
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-[15px] leading-snug font-medium">{m.title}</span>
                  {m.subtitle && (
                    <span className="truncate text-[13px] leading-snug text-muted-foreground">
                      {m.subtitle}
                    </span>
                  )}
                </span>
                {(m.status || m.meta != null) && (
                  <span className="flex max-w-[45%] shrink-0 flex-col items-end gap-1">
                    {m.status}
                    {m.meta != null && (
                      <span
                        className={cn(
                          "max-w-full truncate text-[13px] tabular-nums",
                          m.danger ? "text-destructive" : "text-muted-foreground",
                        )}
                      >
                        {m.meta}
                      </span>
                    )}
                  </span>
                )}
                {onRowClick && (
                  <AltArrowRightIcon
                    aria-hidden="true"
                    className="-mr-1 size-4 shrink-0 text-muted-foreground/70"
                  />
                )}
              </>
            );
            return (
              <div key={row.id} role="listitem" className={phoneItem}>
                {onRowClick ? (
                  <button
                    type="button"
                    aria-current={selected || undefined}
                    onClick={() => onRowClick(row.original)}
                    className={cn(phoneRow, "w-full text-left", selected && "bg-muted")}
                  >
                    {inner}
                  </button>
                ) : (
                  <div className={phoneRow}>{inner}</div>
                )}
              </div>
            );
          })}
        </div>
        {footerEl}
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-col">
      <div className={"-mx-6 overflow-x-auto max-md:-mx-4"}>
        <div
          role="table"
          aria-label={label}
          aria-busy={loading || refreshing || undefined}
          style={{ minWidth }}
        >
          <div role="rowgroup">
            {
              <div
                role="row"
                style={grid}
                className={cn(
                  "grid items-center text-xs font-medium text-muted-foreground",
                  tall ? "gap-6" : "gap-3",
                  "h-10 border-b border-border/70 bg-muted/60 px-6 max-md:px-4",
                )}
              >
                {selection && (
                  <div role="columnheader" className="flex items-center">
                    <Checkbox
                      label={t("common.selectAll")}
                      checked={picked === 0 ? false : picked === rows.length ? true : "mixed"}
                      onChange={toggleAll}
                    />
                  </div>
                )}
                {columns.map((h) => {
                  const meta = h.meta;
                  const right = meta?.align === "right";
                  const sortable = !!meta?.sortable && !!onSortChange;
                  const active = sort?.id === h.id;
                  const content = typeof h.header === "function" ? h.header() : h.header;
                  return (
                    <div
                      key={h.id}
                      role="columnheader"
                      aria-sort={
                        sortable
                          ? active
                            ? sort!.dir === "asc"
                              ? "ascending"
                              : "descending"
                            : "none"
                          : undefined
                      }
                      className={cn(
                        "flex min-w-0 items-center",
                        right && "justify-end text-right",
                        meta?.align === "center" && "justify-center text-center",
                        meta?.highlight && cn(HIGHLIGHT_HEAD, tall ? "-mx-3 px-3" : "-mx-1.5 px-1.5"),
                      )}
                    >
                      {sortable ? (
                        <button
                          type="button"
                          onClick={() =>
                            onSortChange!({
                              id: h.id,
                              dir: active ? (sort!.dir === "desc" ? "asc" : "desc") : "desc",
                            })
                          }
                          className={cn(
                            "inline-flex h-7 items-center gap-1 text-xs font-medium whitespace-nowrap hover:text-foreground",
                            active ? "text-foreground" : "text-muted-foreground",
                          )}
                        >
                          {content}
                          {!active ? (
                            <SortVerticalIcon className="size-3.5" />
                          ) : sort!.dir === "desc" ? (
                            <ArrowDownIcon className="size-3.5" />
                          ) : (
                            <ArrowUpIcon className="size-3.5" />
                          )}
                        </button>
                      ) : (
                        <span className="truncate">{content}</span>
                      )}
                      {meta?.info && <span className="ml-0.5 inline-flex">{meta.info}</span>}
                    </div>
                  );
                })}
              </div>
            }
          </div>

          <div
            aria-hidden="true"
            data-busy={refreshing || undefined}
            className={"table-progress mx-6 max-md:mx-4"}
          />
          <div
            role="rowgroup"
            data-busy={refreshing || undefined}
            className={cn("table-busy", reveal === "on" && "content-in")}
          >
            {showSkeleton &&
              Array.from({ length: skeletonRows }, (_, i) => (
                <div
                  key={i}
                  role="row"
                  aria-hidden="true"
                  style={grid}
                  className={cn(
                    "grid items-center",
                    tall ? "gap-6" : "gap-3",
                    "border-b border-border/70 px-6 last:border-b-0 max-md:px-4",
                    tall ? "min-h-[72px] py-3" : "h-12",
                  )}
                >
                  {selection && <Skeleton className="size-4 rounded-[5px]" />}
                  {columns.map((c, j) => (
                    <div
                      key={c.id}
                      className={cn(
                        "flex",
                        c.meta?.align === "right" && "justify-end",
                        c.meta?.align === "center" && "justify-center",
                      )}
                    >
                      <Skeleton className={cn("h-3.5 rounded-full", j === 0 ? "w-2/3" : "w-1/2")} />
                    </div>
                  ))}
                </div>
              ))}

            {!loading && rows.length === 0 && (
              <div role="row" className={"flex h-12 items-center px-6 text-muted-foreground max-md:px-4"}>
                <span role="cell">{empty ?? t("common.noResults")}</span>
              </div>
            )}

            {rows.map((row) => {
              const clickable = !!onRowClick;
              const selected = selectedId != null && row.id === selectedId;
              return (
                <div
                  key={row.id}
                  role="row"
                  style={grid}
                  tabIndex={clickable ? 0 : undefined}
                  aria-selected={selectedId !== undefined ? selected : undefined}
                  onClick={clickable ? () => onRowClick(row.original) : undefined}
                  onKeyDown={clickable ? (e) => onKey(e, row.original) : undefined}
                  className={cn(
                    "grid items-center",
                    tall ? "gap-6" : "gap-3",
                    "border-b border-border/70 px-6 last:border-b-0 hover:bg-muted/50 max-md:px-4",
                    tall ? "min-h-[72px] py-3" : "h-12",
                    clickable && "cursor-pointer",
                    (selected || (selection?.ids.has(row.id) ?? false)) && "bg-muted",
                  )}
                >
                  {selection && (
                    <div role="cell" className="flex items-center">
                      <Checkbox
                        label={t("common.selectRow")}
                        checked={selection.ids.has(row.id)}
                        onChange={(on) => toggle(row.id, on)}
                      />
                    </div>
                  )}
                  {columns.map((col) => {
                    const meta = col.meta;
                    return (
                      <div
                        key={col.id}
                        role="cell"
                        className={cn(
                          "min-w-0 truncate",
                          meta?.align === "right" && "text-right tabular-nums",
                          meta?.align === "center" && "justify-center text-center tabular-nums",
                          meta?.highlight &&
                            cn(HIGHLIGHT_CELL, tall ? "-mx-3 -my-3 px-3 py-3" : "-mx-1.5 px-1.5"),
                          meta?.className,
                        )}
                      >
                        {col.cell({ row })}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {footerEl}
    </div>
  );
}

/** Phone list item: hairline separator inset by the row padding, none under the last row. */
/** A shaded column: it spills into half the grid gap on each side and fills the row height. */
const HIGHLIGHT_HEAD = "self-stretch bg-foreground/[0.05]";
const HIGHLIGHT_CELL = "flex items-center self-stretch bg-foreground/[0.03]";

const phoneItem =
  "relative after:pointer-events-none after:absolute after:inset-x-3 after:bottom-0 after:h-px after:bg-border/70 last:after:hidden";

/**
 * Phone list row: 56px minimum (64 with a 40px avatar and two lines), press colour on touch.
 * No scale: table rows never press (design rules).
 */
const phoneRow =
  "flex min-h-14 touch-manipulation items-center gap-3 rounded-[12px] px-3 py-2.5 select-none active:bg-muted";

/** Page numbers to show: first, last, the current one and its neighbours; `null` is a gap. */
export function pageItems(page: number, pages: number): (number | null)[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const keep = new Set([1, pages, page - 1, page, page + 1]);
  if (page <= 3) for (const n of [2, 3, 4]) keep.add(n);
  if (page >= pages - 2) for (const n of [pages - 1, pages - 2, pages - 3]) keep.add(n);
  const list = [...keep].filter((n) => n >= 1 && n <= pages).sort((x, y) => x - y);
  const out: (number | null)[] = [];
  for (const n of list) {
    const prev = out[out.length - 1];
    if (typeof prev === "number" && n - prev > 1) out.push(null);
    out.push(n);
  }
  return out;
}

/**
 * The numbered pager under a table. DataTable renders it for `footer.type === "pages"`; custom tables use it directly.
 * Phones: the compact form "‹  1–25 / 340  ›" with 44px buttons (same `onPageChange`, so the page stays in the URL).
 */
export function Pager({
  page,
  pageSize,
  total,
  onPageChange,
}: Omit<Extract<TableFooter, { type: "pages" }>, "type">) {
  const { t } = useT();
  const phone = useIsPhone();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = Math.min(total, (page - 1) * pageSize + 1);
  const to = Math.min(total, page * pageSize);
  const range = t("common.range", {
    from: formatNumber(from),
    to: formatNumber(to),
    total: formatNumber(total),
  });
  if (phone) {
    const big =
      "inline-flex size-11 shrink-0 touch-manipulation items-center justify-center rounded-full text-foreground select-none active:bg-muted disabled:pointer-events-none disabled:opacity-30";
    return (
      <nav
        aria-label={t("common.pages")}
        className="flex items-center justify-between gap-2 pt-2 text-sm text-muted-foreground tabular-nums"
      >
        <button
          type="button"
          aria-label={t("common.previous")}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className={big}
        >
          <AltArrowLeftIcon className="size-5" />
        </button>
        <span aria-live="polite">{range}</span>
        <button
          type="button"
          aria-label={t("common.next")}
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
          className={big}
        >
          <AltArrowRightIcon className="size-5" />
        </button>
      </nav>
    );
  }
  const btn =
    "press inline-flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40";
  return (
    <nav
      aria-label={t("common.pages")}
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-2 text-[13px] text-muted-foreground tabular-nums"
    >
      <span>{range}</span>
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          aria-label={t("common.previous")}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className={btn}
        >
          <AltArrowLeftIcon className="size-4" />
        </button>
        {pageItems(page, pages).map((n, i) =>
          n === null ? (
            <span key={`gap-${i}`} aria-hidden="true" className="inline-flex w-6 justify-center">
              …
            </span>
          ) : (
            <button
              key={n}
              type="button"
              aria-current={n === page ? "page" : undefined}
              onClick={() => onPageChange(n)}
              className={cn(btn, "font-medium", n === page && "bg-muted text-foreground")}
            >
              {formatNumber(n)}
            </button>
          ),
        )}
        <button
          type="button"
          aria-label={t("common.next")}
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
          className={btn}
        >
          <AltArrowRightIcon className="size-4" />
        </button>
      </div>
    </nav>
  );
}
