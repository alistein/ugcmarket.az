"use client";

import type { ReactNode } from "react";
import { useKeyboardInset } from "@/lib/use-keyboard-inset";
import { cn } from "@/lib/utils";

/**
 * A screen's one main action (Settings "Yadda saxla"), pinned on phones and in place on desktop.
 *
 *   <PhoneActionBar>
 *     <Button type="submit" form="settings-form" disabled={!dirty}>{t("common.save")}</Button>
 *   </PhoneActionBar>
 *
 * Desktop (768px and up): `display: contents`, so the children sit exactly where the bar is written,
 * as if it were not there. Phones: a bar fixed just above the tab bar, buttons 44px tall sharing the
 * width, on the page background with a hairline on top; a spacer keeps the page's last content
 * scrollable past it. With the on-screen keyboard open it rides on top of the keyboard.
 * One coral button at most (the one main action). Not inside a DetailSheet: that has its own `actions`.
 */
export function PhoneActionBar({ children, className }: { children: ReactNode; className?: string }) {
  const keyboard = useKeyboardInset();
  return (
    <>
      <div aria-hidden="true" className="h-[68px] md:hidden" />
      <div
        style={keyboard ? { bottom: keyboard } : undefined}
        className={cn(
          "md:contents",
          "max-md:fixed max-md:inset-x-0 max-md:bottom-[calc(var(--tab-bar-h)+env(safe-area-inset-bottom,0px))] max-md:z-20 max-md:flex max-md:gap-2 max-md:bg-background max-md:px-4 max-md:py-3 max-md:shadow-[inset_0_1px_0_var(--border)]",
          "max-md:[&>[data-slot=button]]:h-11 max-md:[&>[data-slot=button]]:flex-1",
          className,
        )}
      >
        {children}
      </div>
    </>
  );
}
