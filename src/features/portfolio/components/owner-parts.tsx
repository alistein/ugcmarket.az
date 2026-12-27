"use client";

import { Loading03Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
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
import { useMediaQuery } from "@/lib/use-media-query";
import { cn } from "@/lib/utils";
import type { PortfolioVideo } from "@/schemas";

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

/** Pick videos by their covers. The number is the place in the folder, so the order is chosen by tapping. */
export function VideoPicker({
  videos,
  value,
  onChange,
  ordered,
}: {
  videos: PortfolioVideo[];
  value: string[];
  onChange: (ids: string[]) => void;
  ordered?: boolean;
}) {
  const t = useTranslations("portfolio");
  if (!videos.length) return <p className="text-muted-foreground">{t("owner.pickEmpty")}</p>;
  return (
    <ul className="grid grid-cols-3 gap-2">
      {videos.map((v) => {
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
                <img src={v.cover_url} alt="" loading="lazy" className="size-full object-cover" />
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

/** Folders or brands as chips to switch on and off. */
export function ToggleChips({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: string; name: string; fixed?: boolean }[];
  value: string[];
  onChange: (ids: string[]) => void;
  label: string;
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
      </div>
    </fieldset>
  );
}
