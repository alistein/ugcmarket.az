"use client";

import type { ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { CloseIcon } from "@solar-icons/react/linear/close";
import { useT } from "./i18n";
import { useKeyboardInset } from "@/lib/use-keyboard-inset";
import { cn } from "@/lib/utils";

/**
 * Modal sheet that rises from the bottom (phones: filters, the "more" tab, pickers).
 *
 *   <BottomSheet open={open} onOpenChange={setOpen} title={t("common.filters")}
 *     footer={<Button className="flex-1" onClick={() => setOpen(false)}>{t("common.done")}</Button>}>
 *     …rows…
 *   </BottomSheet>
 *
 * - Up to 85dvh tall, 22px top corners, a title row with a 44px close button, the body scrolls inside
 *   (`overscroll-behavior: contain`, so the page behind never moves).
 * - `footer` is pinned under the body: a flex row, give buttons `flex-1` to share the width. It keeps
 *   `12px + env(safe-area-inset-bottom)` below it and rides above the on-screen keyboard.
 * - z-50, backdrop z-50 too (portalled later, so it also dims a full-screen DetailSheet underneath): above
 *   the tab bar (z-30). Escape, backdrop tap and the close button close it.
 * - The body pads 16px on the sides; rows that should bleed to the edges use `-mx-4 px-4`.
 *
 * Motion: translateY 100% → 0 in 500ms `--ease-drawer`, back down in 300ms; the backdrop fades with it.
 * Reduced motion: fade only (the global rule drops the translate). No swipe-to-dismiss.
 */
export function BottomSheet({
  open,
  onOpenChange,
  title,
  footer,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
}) {
  const { t } = useT();
  const keyboard = useKeyboardInset();
  return (
    <Dialog.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-[oklch(0.2_0.012_50/0.2)] transition-opacity duration-500 ease-(--ease-drawer) data-ending-style:opacity-0 data-ending-style:duration-300 data-starting-style:opacity-0" />
        <Dialog.Popup
          style={keyboard ? { bottom: keyboard, maxHeight: `calc(85dvh - ${keyboard}px)` } : undefined}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[85dvh] w-full max-w-[640px] flex-col rounded-t-[22px] bg-card text-sm shadow-(--shadow-float) transition-[translate,opacity] duration-500 ease-(--ease-drawer) outline-none data-ending-style:translate-y-full data-ending-style:duration-300 data-starting-style:translate-y-full motion-reduce:data-ending-style:opacity-0 motion-reduce:data-starting-style:opacity-0"
        >
          <div className="flex h-14 shrink-0 items-center gap-2 pr-2 pl-5">
            <Dialog.Title className="m-0 min-w-0 flex-1 truncate text-[17px] leading-tight font-semibold tracking-[-0.01em]">
              {title}
            </Dialog.Title>
            <Dialog.Close
              aria-label={t("common.close")}
              className="inline-flex size-11 shrink-0 touch-manipulation items-center justify-center rounded-full text-muted-foreground select-none hover:bg-muted hover:text-foreground active:bg-muted"
            >
              <CloseIcon className="size-5" />
            </Dialog.Close>
          </div>
          <div
            className={cn(
              "min-h-0 flex-1 overflow-y-auto overscroll-contain px-4",
              footer ? "pb-2" : "pb-[calc(16px+env(safe-area-inset-bottom,0px))]",
            )}
          >
            {children}
          </div>
          {footer && (
            <div
              className={cn(
                "flex shrink-0 items-center gap-2 px-4 pt-3 shadow-[inset_0_1px_0_var(--border)]",
                keyboard ? "pb-3" : "pb-[calc(12px+env(safe-area-inset-bottom,0px))]",
              )}
            >
              {footer}
            </div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
