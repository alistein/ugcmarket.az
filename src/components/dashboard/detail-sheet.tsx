"use client";

import type { ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { AltArrowLeftIcon } from "@solar-icons/react/linear/alt-arrow-left";
import { CloseIcon } from "@solar-icons/react/linear/close";
import { MenuDotsIcon } from "@solar-icons/react/linear/menu-dots";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "./i18n";
import { useIsPhone } from "@/lib/use-is-phone";
import { cn } from "@/lib/utils";

/** An action in the "…" menu of the sheet's action bar (`moreActions`). */
export type SheetMenuAction = {
  label: string;
  /** One short muted line under the label: what the action does (e.g. closing declines applications). */
  hint?: string;
  onClick: () => void;
  /** Red text (delete, block). Still confirm with ConfirmDialog from `onClick`. */
  destructive?: boolean;
  disabled?: boolean;
};

/**
 * Right side sheet (prototype: Listings / Creators): 480px, full height, list stays behind it.
 * Header (title + close, then `meta` line: avatar, pill...), a scrolling body, and a pinned action bar.
 *
 * The URL owns `open`: `open={!!search.open}` and `onClose={() => navigate({ search: (s) => ({ ...s, open: undefined }) })}`.
 * Escape, backdrop click and the close button all call `onClose`.
 *
 * Phones (below 768px): a full-screen page over everything, the tab bar included. A top bar with a 44px
 * back arrow (calls `onClose`) and `headerEnd`, then title, meta and body scrolling under it, and the
 * action bar pinned at the bottom above the home indicator, its buttons sharing the width. For the
 * system back gesture to close it, open it with `useSheetHistory()` (`@/lib/use-sheet-history`).
 *
 * Motion: slides in from the right, 500ms `--ease-drawer`, out along the same path in 300ms; the backdrop
 * fades with it. Reduced motion: a plain fade. The body does not fade itself: the feature sheets put
 * `content-in` on their body when the detail query resolves (one fade, never two).
 */
export function DetailSheet({
  open,
  onClose,
  title,
  meta,
  actions,
  moreActions,
  headerEnd,
  avatar,
  titleEnd,
  loading = false,
  children,
  className,
  bodyClassName,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  /** Line under the title: Avatar + name, StatusPill, handle. */
  meta?: ReactNode;
  /**
   * A 48px Avatar left of the title (person sheets). Title and `meta` then stack beside it, and the
   * row is centred on it. Not in the admin panel's sheet yet.
   */
  avatar?: ReactNode;
  /** A small outline Button right of the title on every screen size ("View profile"). */
  titleEnd?: ReactNode;
  /**
   * Pinned bottom bar, right-aligned. One coral (default) Button at most; the rest outline. Keep it to two
   * buttons; put the rest in `moreActions`. Phones: kit Buttons placed directly here share the width.
   */
  actions?: ReactNode;
  /** Third and later actions: a "…" button at the start of the action bar opens them as a menu. */
  moreActions?: SheetMenuAction[];
  /**
   * Small controls at the top right (Review: previous / next chevrons and "3 / 12"). Desktop: before the
   * close button. Phones: right end of the top bar. Icon buttons should be `size-9 max-md:size-11`.
   */
  headerEnd?: ReactNode;
  /** Shows a skeleton instead of `children` (title can be a skeleton too). */
  loading?: boolean;
  children?: ReactNode;
  className?: string;
  /** The scrolling part: a body that scrolls inside itself (a chat) turns this one's scrolling off. */
  bodyClassName?: string;
}) {
  const { t } = useT();
  const phone = useIsPhone();
  const close = (
    <Dialog.Close
      aria-label={t("common.closeSheet")}
      title={t("common.close")}
      className={cn(
        "inline-flex size-9 shrink-0 press items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground",
        // Next to a `titleEnd` button: 4px apart instead of the row's 12px, so the two read as one group.
        titleEnd && "-ml-2",
      )}
    >
      <CloseIcon className="size-[18px]" />
    </Dialog.Close>
  );
  const more = moreActions && moreActions.length > 0 && (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            aria-label={t("common.moreActions")}
            className="max-md:size-11"
          />
        }
      >
        <MenuDotsIcon className="size-[18px]" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" sideOffset={8} className="w-auto">
        {moreActions.map((a) => (
          <DropdownMenuItem
            key={a.label}
            variant={a.destructive ? "destructive" : "default"}
            disabled={a.disabled}
            onClick={a.onClick}
            className={cn("max-md:min-h-11", a.hint && "flex-col items-start gap-0.5")}
          >
            {a.label}
            {a.hint && (
              <span className="max-w-60 text-xs text-muted-foreground group-focus/dropdown-menu-item:text-muted-foreground">
                {a.hint}
              </span>
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-[oklch(0.2_0.012_50/0.2)] transition-opacity duration-500 ease-(--ease-drawer) data-ending-style:opacity-0 data-ending-style:duration-300 data-starting-style:opacity-0" />
        <Dialog.Popup
          className={cn(
            "fixed inset-y-0 right-0 z-50 flex w-[480px] max-w-full flex-col rounded-l-[22px] bg-card text-sm shadow-(--shadow-float) transition-[translate,opacity] duration-500 ease-(--ease-drawer) outline-none data-ending-style:translate-x-full data-ending-style:duration-300 data-starting-style:translate-x-full motion-reduce:data-ending-style:opacity-0 motion-reduce:data-starting-style:opacity-0",
            "max-md:w-full max-md:rounded-none max-md:shadow-none",
            className,
          )}
        >
          {phone && (
            <div className="flex h-[calc(52px+env(safe-area-inset-top,0px))] shrink-0 items-end px-1 pt-[env(safe-area-inset-top,0px)] pb-1">
              <Dialog.Close
                aria-label={t("common.back")}
                className="inline-flex size-11 shrink-0 touch-manipulation items-center justify-center rounded-full text-foreground select-none active:bg-muted"
              >
                <AltArrowLeftIcon className="size-6" />
              </Dialog.Close>
              {headerEnd && <div className="ml-auto flex items-center gap-0.5 pr-1">{headerEnd}</div>}
            </div>
          )}
          <div
            className={cn(
              "flex min-h-0 flex-1 flex-col gap-[22px] overflow-y-auto px-6 pt-5 pb-6 max-md:gap-5 max-md:overscroll-contain max-md:px-4 max-md:pt-1",
              bodyClassName,
            )}
          >
            <div className="flex flex-col gap-2.5">
              <div className={cn("flex gap-3", avatar ? "items-center" : "items-start")}>
                {avatar ? (
                  // Person sheets: avatar on the left, name and meta stacked beside it.
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    {avatar}
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <Dialog.Title className="m-0 text-xl leading-[1.3] font-semibold tracking-[-0.02em] [overflow-wrap:anywhere] max-md:text-[22px]">
                        {loading && !title ? <Skeleton className="h-6 w-2/3 rounded-full" /> : title}
                      </Dialog.Title>
                      {meta && <div className="flex flex-wrap items-center gap-x-2 gap-y-1">{meta}</div>}
                    </div>
                  </div>
                ) : (
                  <Dialog.Title className="mt-1.5 mb-0 min-w-0 flex-1 text-xl leading-[1.3] font-semibold tracking-[-0.02em] max-md:mt-0 max-md:text-[22px]">
                    {loading && !title ? <Skeleton className="h-6 w-2/3 rounded-full" /> : title}
                  </Dialog.Title>
                )}
                {titleEnd && <div className="flex shrink-0 items-center gap-2">{titleEnd}</div>}
                {!phone && headerEnd && <div className="flex shrink-0 items-center gap-0.5">{headerEnd}</div>}
                {!phone && close}
              </div>
              {!avatar && meta && <div className="flex flex-wrap items-center gap-x-3 gap-y-2">{meta}</div>}
            </div>
            {loading ? (
              <div className="flex flex-col gap-3" aria-hidden="true">
                <Skeleton className="h-8 w-1/2 rounded-full" />
                <Skeleton className="h-4 w-full rounded-full" />
                <Skeleton className="h-4 w-5/6 rounded-full" />
                <Skeleton className="h-4 w-2/3 rounded-full" />
              </div>
            ) : (
              children
            )}
          </div>
          {(actions || more) && (
            <div
              className={cn(
                "flex shrink-0 flex-wrap justify-end gap-2 px-6 pt-4 pb-5",
                "max-md:px-4 max-md:pt-3 max-md:pb-[calc(12px+env(safe-area-inset-bottom,0px))] max-md:shadow-[inset_0_1px_0_var(--border)]",
                "max-md:[&>[data-slot=button]]:h-11 max-md:[&>[data-slot=button]]:flex-1",
                "max-md:[&>[data-slot=button][aria-haspopup]]:flex-none",
              )}
            >
              {more}
              {actions}
            </div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** A titled block inside the sheet body ("Müraciətlər", "Paylaşımlar", "Əlaqə"): 12px muted heading. */
export function SheetSection({
  title,
  children,
  className,
}: {
  title: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("flex flex-col gap-1", className)}>
      <h3 className="mt-0 mb-1 text-xs font-medium tracking-normal text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

/** Big number + small label, for the 3-up stats row at the top of a sheet. */
export function SheetStat({ value, label }: { value: ReactNode; label: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[30px] leading-[1.1] font-semibold tracking-[-0.025em] tabular-nums">
        {value}
      </span>
      <span className="text-[13px] text-muted-foreground">{label}</span>
    </div>
  );
}
