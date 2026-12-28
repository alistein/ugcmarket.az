"use client";

import { Add01Icon, Loading03Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AddPortfolioSheet } from "@/features/creators/components/portfolio-editor";
import { usePendingPortfolioUrls } from "@/features/creators/hooks";
import { useMediaQuery } from "@/lib/use-media-query";
import { thumb } from "@/lib/image";
import { cn } from "@/lib/utils";
import type { PortfolioVideo } from "@/schemas";
import { PendingTile } from "./video-tile";

/** The owner's forms: a tall sheet on phones, a side panel on computers. The button stays in reach. */
export function FormSheet({
  open,
  onClose,
  title,
  body,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  body?: string;
  children: React.ReactNode;
}) {
  const desktop = useMediaQuery("(min-width: 640px)");
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side={desktop ? "right" : "bottom"}
        className="data-[side=bottom]:h-[calc(100dvh-0.5rem)] sm:max-w-md!"
      >
        <SheetHeader className="pr-14 pb-5">
          <SheetTitle className="text-lg font-semibold">{title}</SheetTitle>
          {body && <p className="text-pretty text-muted-foreground">{body}</p>}
        </SheetHeader>
        {children}
      </SheetContent>
    </Sheet>
  );
}

export const FORM_BODY =
  "grid min-h-0 flex-1 content-start gap-5 overflow-y-auto overscroll-contain px-6 pb-4";

export function SubmitButton({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <Button
      type="submit"
      disabled={pending}
      className="w-full shrink-0 text-[15px] font-semibold max-sm:h-12"
    >
      {pending && (
        <HugeiconsIcon
          icon={Loading03Icon}
          strokeWidth={2}
          className="animate-spin"
          data-icon="inline-start"
        />
      )}
      {children}
    </Button>
  );
}

/** Before anything that can't be undone. */
export function Confirm({
  open,
  onOpenChange,
  title,
  body,
  pending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  body: string;
  pending: boolean;
  onConfirm: () => void;
}) {
  const t = useTranslations("portfolio.owner");
  return (
    <Dialog open={open} onOpenChange={(o) => !pending && onOpenChange(o)}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle className="text-lg leading-snug font-semibold break-words">{title}</DialogTitle>
          <DialogDescription className="text-pretty">{body}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="secondary" disabled={pending} onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button variant="destructive" disabled={pending} onClick={onConfirm}>
            {t("delete")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Videos added from inside a form (the first box of VideoPicker). The check can take up to a minute, so
 * `onAdded` runs when it ends, and saving first waits for `settled`: false means a link was refused, and its
 * window is open again with the reason.
 */
export function useNewVideos(onAdded: (id: string) => void) {
  const [ids, setIds] = useState<string[]>([]);
  const checking = useRef(new Set<Promise<boolean>>());
  const onAdding = (added: Promise<string | null>) => {
    const done: Promise<boolean> = added.then((id) => {
      checking.current.delete(done);
      if (!id) return false;
      setIds((x) => [id, ...x]);
      onAdded(id);
      return true;
    });
    checking.current.add(done);
  };
  const settled = async () => (await Promise.all(checking.current)).every(Boolean);
  return { ids, onAdding, settled };
}

/**
 * Pick videos by their covers. The number is the place in the folder, so the order is chosen by tapping.
 * The first box adds a new video (founders, 2026-12-28), which then stands right after it, already chosen.
 */
export function VideoPicker({
  videos,
  value,
  onChange,
  ordered,
  added,
  folderIds,
}: {
  videos: PortfolioVideo[];
  value: string[];
  onChange: (ids: string[]) => void;
  ordered?: boolean;
  added: Pick<ReturnType<typeof useNewVideos>, "ids" | "onAdding">;
  /** Folders a new video goes into at once. Omitted: "Ən yaxşı işlər". */
  folderIds?: string[];
}) {
  const t = useTranslations("portfolio");
  const pending = usePendingPortfolioUrls();
  const [adding, setAdding] = useState(false);
  const isNew = (v: PortfolioVideo) => added.ids.includes(v.id);
  return (
    <ul className="grid grid-cols-3 gap-2">
      <li>
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 rounded-xl bg-muted px-1 text-center text-xs font-medium outline-none [transition:scale_160ms_var(--ease-out)] focus-visible:ring-4 focus-visible:ring-ring/40 active:scale-[0.97]"
        >
          <span className="flex size-10 items-center justify-center rounded-full bg-card shadow-(--shadow-soft)">
            <HugeiconsIcon icon={Add01Icon} strokeWidth={2} className="size-4.5" />
          </span>
          {t("owner.addVideo")}
        </button>
        {/* React events pass through portals: without this, adding a video would also submit the form around. */}
        <div className="contents" onSubmit={(e) => e.stopPropagation()}>
          <AddPortfolioSheet
            open={adding}
            onOpenChange={setAdding}
            folderIds={folderIds}
            onAdding={added.onAdding}
          />
        </div>
      </li>
      {pending.map((url, i) => (
        <li key={`pending-${i}-${url}`}>
          <PendingTile className="rounded-xl text-xs sm:rounded-xl" />
        </li>
      ))}
      {[...videos.filter(isNew), ...videos.filter((v) => !isNew(v))].map((v) => {
        const at = value.indexOf(v.id);
        const on = at >= 0;
        return (
          <li key={v.id}>
            <button
              type="button"
              aria-pressed={on}
              aria-label={v.title ?? t("sheet.untitled")}
              onClick={() => onChange(on ? value.filter((id) => id !== v.id) : [...value, v.id])}
              className="relative block aspect-[3/4] w-full overflow-hidden rounded-xl bg-muted outline-none [transition:scale_160ms_var(--ease-out)] focus-visible:ring-4 focus-visible:ring-ring/40 active:scale-[0.97]"
            >
              {v.cover_url ? (
                // eslint-disable-next-line @next/next/no-img-element -- our own storage URL
                <img src={thumb(v.cover_url, 256)} alt="" loading="lazy" className="size-full object-cover" />
              ) : (
                <span className="line-clamp-4 p-2 text-left text-xs text-muted-foreground">
                  {v.title ?? t("sheet.untitled")}
                </span>
              )}
              <span
                aria-hidden
                className={cn(
                  "absolute inset-0 rounded-xl [transition:background-color_150ms_ease] ring-inset",
                  on ? "bg-black/20 ring-3 ring-primary" : "ring-1 ring-foreground/[0.06]",
                )}
              />
              <span
                aria-hidden
                className={cn(
                  "absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                  on
                    ? "bg-primary text-primary-foreground"
                    : "bg-black/25 ring-2 ring-white/90 backdrop-blur-sm ring-inset",
                )}
              >
                {on && (ordered ? at + 1 : "✓")}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Folders or brands as chips to switch on and off, and one more to make a new one. */
export function ToggleChips({
  options,
  value,
  onChange,
  label,
  add,
}: {
  options: { id: string; name: string; fixed?: boolean }[];
  value: string[];
  onChange: (ids: string[]) => void;
  label: string;
  add?: { label: string; onClick: () => void };
}) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = o.fixed || value.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={on}
              disabled={o.fixed}
              onClick={() => onChange(on ? value.filter((id) => id !== o.id) : [...value, o.id])}
              className={cn(
                "inline-flex h-10 max-w-full press items-center rounded-full px-4 text-sm font-medium outline-none focus-visible:ring-4 focus-visible:ring-ring/25 disabled:opacity-60",
                on ? "bg-foreground text-background" : "bg-muted text-foreground",
              )}
            >
              <span className="truncate">{o.name}</span>
            </button>
          );
        })}
        {add && (
          <button
            type="button"
            onClick={add.onClick}
            className="inline-flex h-10 press items-center gap-1.5 rounded-full px-4 text-sm font-medium ring-1 ring-foreground/15 outline-none ring-inset focus-visible:ring-4 focus-visible:ring-ring/25"
          >
            <HugeiconsIcon icon={Add01Icon} strokeWidth={2} className="size-4" />
            {add.label}
          </button>
        )}
      </div>
    </fieldset>
  );
}
