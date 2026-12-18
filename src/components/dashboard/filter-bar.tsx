"use client";

import { Children, createContext, isValidElement, useContext, useId, useState, type ReactNode } from "react";
import { Menu } from "@base-ui/react/menu";
import { AltArrowDownIcon } from "@solar-icons/react/linear/alt-arrow-down";
import { ArrowDownIcon } from "@solar-icons/react/linear/arrow-down";
import { ArrowUpIcon } from "@solar-icons/react/linear/arrow-up";
import { CheckIcon } from "@solar-icons/react/linear/check";
import { SortVerticalIcon } from "@solar-icons/react/linear/sort-vertical";
import { TuningIcon } from "@solar-icons/react/linear/tuning";
import { BottomSheet } from "./bottom-sheet";
import type { TableSort } from "./data-table";
import { Button } from "@/components/ui/button";
import { useT } from "./i18n";
import { useIsPhone } from "@/lib/use-is-phone";
import { cn } from "@/lib/utils";

/** Where a FilterSelect renders: the desktop joined row, or a radio group in the phone filter sheet. */
const FilterMode = createContext<"bar" | "sheet">("bar");

/**
 * Sorting for phones (no table header there). Pass the same sort the DataTable gets:
 *
 *   sort={{ options: sortOptionsFrom(cols), value: tableSort, onChange: onSortChange }}
 *
 * Choosing another column sorts it descending; choosing the active one flips the direction (as the
 * table header does). Ignored on desktop: the header sorts there.
 */
export type FilterSort = {
  options: FilterOption[];
  value: TableSort | null | undefined;
  onChange: (sort: TableSort) => void;
};

/**
 * One row of filters (design rules): one joined control of custom dropdowns + a "Təmizlə" text button.
 *
 *   <FilterBar canClear={hasFilters} onClear={() => navigate({ search: (s) => ({ ...s, status: undefined, city: undefined }) })}>
 *     <FilterSelect name={t("creators.status")} value={search.status ?? ""} options={statusOptions}
 *       onChange={(v) => navigate({ search: (s) => ({ ...s, status: v || undefined, page: undefined }) })} />
 *     <FilterSelect ... />
 *   </FilterBar>
 *
 * Connected filters: each list should offer only values that still match the other filters. Pass
 * `options` already narrowed (from the API's facets for the current filters); the chosen value always stays.
 *
 * Phones (below 768px): the search fills the row and the dropdowns collapse into one "Filtrlər · 2"
 * button that opens a BottomSheet: every FilterSelect becomes a labelled group of 44px radio rows (same
 * options, same onChange, so the URL state is identical), then the `sort` group when given, and a footer
 * with "Təmizlə" (calls `onClear`) and "Hazır". Changes apply at once; the list updates behind the sheet.
 */
export function FilterBar({
  children,
  search,
  canClear,
  onClear,
  label,
  sort,
  activeCount,
  className,
}: {
  children?: ReactNode;
  /** The page's SearchInput: first in the row, before the dropdowns. */
  search?: ReactNode;
  canClear: boolean;
  onClear: () => void;
  /** Accessible group name. Defaults to "Filtrlər". */
  label?: string;
  /** Phones only: the sort group in the filter sheet (see FilterSort). */
  sort?: FilterSort;
  /**
   * Phones only: the number on the "Filtrlər · N" button. Default: the direct FilterSelect children
   * with a value. Pass it when the selects are wrapped in another component.
   */
  activeCount?: number;
  className?: string;
}) {
  const { t } = useT();
  const phone = useIsPhone();
  if (phone) {
    return (
      <PhoneFilters
        search={search}
        canClear={canClear}
        onClear={onClear}
        label={label ?? t("common.filters")}
        sort={sort}
        activeCount={activeCount ?? countActive(children)}
        className={className}
      >
        {children}
      </PhoneFilters>
    );
  }
  return (
    <div
      role="group"
      aria-label={label ?? t("common.filters")}
      className={cn("flex flex-wrap items-center gap-x-3 gap-y-2", className)}
    >
      {search}
      <div className="inline-flex min-h-9 flex-wrap items-stretch rounded-[18px] bg-card shadow-control [&>*+*]:shadow-[inset_1px_0_0_var(--border)]">
        {children}
      </div>
      {canClear && (
        <button
          type="button"
          onClick={onClear}
          className="h-9 press px-1 text-[13px] font-medium text-muted-foreground hover:text-foreground"
        >
          {t("common.clear")}
        </button>
      )}
    </div>
  );
}

function countActive(children: ReactNode) {
  return Children.toArray(children).filter(
    (c) => isValidElement<{ value?: unknown }>(c) && c.type === FilterSelect && !!c.props.value,
  ).length;
}

function PhoneFilters({
  children,
  search,
  canClear,
  onClear,
  label,
  sort,
  activeCount,
  className,
}: {
  children?: ReactNode;
  search?: ReactNode;
  canClear: boolean;
  onClear: () => void;
  label: string;
  sort?: FilterSort;
  activeCount: number;
  className?: string;
}) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const hasFilters = Children.toArray(children).length > 0;
  return (
    <div role="group" aria-label={label} className={cn("flex items-center gap-2", className)}>
      {search && <div className="flex min-w-0 flex-1">{search}</div>}
      {(hasFilters || sort) && (
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          className={cn(
            "inline-flex h-11 shrink-0 press touch-manipulation items-center gap-1.5 rounded-full bg-card pr-4 pl-3.5 text-[15px] font-medium whitespace-nowrap shadow-control select-none",
            activeCount ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {hasFilters ? <TuningIcon className="size-[18px]" /> : <SortVerticalIcon className="size-[18px]" />}
          <span className="tabular-nums">
            {activeCount ? t("common.filtersCount", { n: activeCount }) : label}
          </span>
        </button>
      )}
      <BottomSheet
        open={open}
        onOpenChange={setOpen}
        title={label}
        footer={
          <>
            {hasFilters && (
              <Button variant="outline" className="h-11 flex-1" disabled={!canClear} onClick={onClear}>
                {t("common.clear")}
              </Button>
            )}
            <Button className="h-11 flex-1" onClick={() => setOpen(false)}>
              {t("common.done")}
            </Button>
          </>
        }
      >
        <FilterMode.Provider value="sheet">
          <div className="flex flex-col [&>*+*]:shadow-[0_-1px_0_var(--border)]">
            {children}
            {sort && sort.options.length > 0 && <SortGroup sort={sort} bare={!hasFilters} />}
          </div>
        </FilterMode.Provider>
      </BottomSheet>
    </div>
  );
}

/** An option row inside an open group: 44px, text lined up with the group name (after its icon). */
const sheetRow =
  "-mx-4 flex h-11 w-[calc(100%+32px)] touch-manipulation items-center justify-between gap-4 pr-4 pl-[52px] text-left text-base select-none active:bg-muted";

/**
 * One accordion group of the phone filter sheet: icon, name and the chosen value on a 56px header;
 * tapping it shows or hides the radio rows. Groups start closed so the sheet opens short. The open state is
 * short-lived UI (useState). No height animation (layout); the chevron turns and the rows fade in.
 */
function SheetGroup({
  name,
  icon,
  summary,
  active,
  children,
}: {
  name: string;
  icon?: ReactNode;
  /** The chosen value ("Hamısı" when none). */
  summary: string;
  /** A filter is set: the summary shows in full colour. */
  active: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="-mx-4 flex h-14 w-[calc(100%+32px)] touch-manipulation items-center gap-3 px-4 text-left select-none active:bg-muted"
      >
        <span aria-hidden="true" className="inline-flex shrink-0 text-muted-foreground [&_svg]:size-[22px]">
          {icon ?? <TuningIcon />}
        </span>
        <span className="min-w-0 flex-1 truncate text-[17px] font-semibold tracking-[-0.01em]">{name}</span>
        <span
          className={cn(
            "max-w-[45%] truncate text-[15px]",
            active ? "font-medium text-foreground" : "text-muted-foreground",
          )}
        >
          {summary}
        </span>
        <AltArrowDownIcon
          aria-hidden="true"
          className={cn(
            "size-[18px] shrink-0 text-muted-foreground transition-[rotate] duration-200 ease-out",
            open && "rotate-180",
          )}
        />
      </button>
      {open && (
        <div id={id} role="radiogroup" aria-label={name} className="flex content-in flex-col pb-2">
          {children}
        </div>
      )}
    </div>
  );
}

/** `bare`: the sheet holds only the sort (no filters), so the rows show without a group header. */
function SortGroup({ sort, bare }: { sort: FilterSort; bare?: boolean }) {
  const { t } = useT();
  const rows = sort.options.map((o) => {
    const active = sort.value?.id === o.value;
    const dir = active ? sort.value!.dir : null;
    return (
      <button
        key={o.value}
        type="button"
        role="radio"
        aria-checked={active}
        aria-label={dir ? `${o.label}, ${t(dir === "asc" ? "common.sortAsc" : "common.sortDesc")}` : o.label}
        onClick={() => sort.onChange({ id: o.value, dir: active && dir === "desc" ? "asc" : "desc" })}
        className={cn(sheetRow, bare && "pl-4", active && "font-semibold")}
      >
        <span className="min-w-0 truncate">{o.label}</span>
        {dir === "desc" && <ArrowDownIcon className="size-4 shrink-0" />}
        {dir === "asc" && <ArrowUpIcon className="size-4 shrink-0" />}
      </button>
    );
  });
  if (bare)
    return (
      <div role="radiogroup" aria-label={t("common.sort")} className="flex flex-col py-1">
        {rows}
      </div>
    );
  return (
    <SheetGroup
      name={t("common.sort")}
      icon={<SortVerticalIcon />}
      summary={sort.options.find((o) => o.value === sort.value?.id)?.label ?? "–"}
      active={!!sort.value}
    >
      {rows}
    </SheetGroup>
  );
}

export type FilterOption = { value: string; label: string };

/**
 * A dropdown inside FilterBar. `value` "" means all: the trigger then shows `name` in muted grey and the
 * list starts with "Hamısı". Base UI Menu: arrow keys, typeahead, Escape and outside click built in.
 * In the phone filter sheet it renders as a labelled group of radio rows instead (same props).
 */
export function FilterSelect({
  name,
  icon,
  value,
  options,
  onChange,
  allLabel,
}: {
  /** Dimension name shown when nothing is chosen ("Status", "Şəhər"). */
  name: string;
  /** Phone filter sheet: the group's icon (Solar linear). Not shown in the desktop row. */
  icon?: ReactNode;
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
  /** Name of the "" choice when it is not "all": a sort's default order ("Tarix"). Default "Hamısı". */
  allLabel?: string;
}) {
  const { t } = useT();
  const mode = useContext(FilterMode);
  const current = options.find((o) => o.value === value);
  const items: FilterOption[] = [{ value: "", label: allLabel ?? t("common.all") }, ...options];
  if (mode === "sheet") {
    return (
      <SheetGroup
        name={name}
        icon={icon}
        summary={current?.label ?? allLabel ?? t("common.all")}
        active={!!value}
      >
        {items.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value || "__all"}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => !on && onChange(o.value)}
              className={cn(sheetRow, on && "font-semibold")}
            >
              <span className="min-w-0 truncate">{o.label}</span>
              {on && <CheckIcon className="size-4 shrink-0" />}
            </button>
          );
        })}
      </SheetGroup>
    );
  }
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        aria-label={name}
        className={cn(
          "inline-flex h-9 items-center gap-1.5 pr-3 pl-4 text-[13px] font-medium whitespace-nowrap transition-colors first:rounded-l-[18px] last:rounded-r-[18px] hover:bg-muted data-popup-open:bg-muted",
          value ? "text-foreground" : "text-muted-foreground",
        )}
      >
        <span>{current?.label ?? name}</span>
        <AltArrowDownIcon className="size-3.5 shrink-0 text-muted-foreground" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="start" sideOffset={6} className="z-50 outline-none">
          <Menu.Popup className="flex max-h-(--available-height) min-w-[184px] origin-(--transform-origin) flex-col gap-px overflow-y-auto rounded-[14px] bg-card p-1 shadow-popover transition-[opacity,scale] duration-200 ease-out outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:scale-95 data-starting-style:opacity-0">
            <Menu.RadioGroup value={value} onValueChange={(v) => onChange(String(v))}>
              {items.map((o) => (
                <Menu.RadioItem
                  key={o.value || "__all"}
                  value={o.value}
                  closeOnClick
                  className="flex h-8 cursor-default items-center justify-between gap-4 rounded-[10px] px-2.5 text-left text-[13px] font-medium whitespace-nowrap text-foreground outline-none select-none data-highlighted:bg-muted data-checked:font-semibold"
                >
                  <span>{o.label}</span>
                  <Menu.RadioItemIndicator className="inline-flex">
                    <CheckIcon className="size-3.5 shrink-0" />
                  </Menu.RadioItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
