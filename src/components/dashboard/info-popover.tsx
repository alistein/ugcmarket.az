"use client";

import { Popover } from "@base-ui/react/popover";
import { InfoCircleIcon } from "@solar-icons/react/linear/info-circle";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A small "i" that opens a short explanation on click (a column header, a stat). Click, not hover, so it
 * works the same on touch. The box looks like the kit's tooltip; it scales in from the icon.
 */
export function InfoPopover({
  label,
  children,
  className,
}: {
  /** Accessible name of the icon button, e.g. "ER nədir?". */
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={label}
        className={cn(
          "inline-flex size-6 items-center justify-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-popup-open:text-foreground",
          className,
        )}
      >
        <InfoCircleIcon aria-hidden="true" className="size-3.5" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" sideOffset={6} className="z-50">
          <Popover.Popup
            className={cn(
              "max-w-64 origin-(--transform-origin) rounded-xl bg-foreground px-3 py-2 text-xs leading-relaxed font-normal text-pretty text-background shadow-(--shadow-soft) outline-none",
              "[transition:opacity_200ms_var(--ease-out),scale_200ms_var(--ease-out)] data-ending-style:scale-95 data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:scale-95 data-starting-style:opacity-0",
            )}
          >
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
