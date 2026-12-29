"use client";

import * as React from "react";
import { Dialog as SheetPrimitive } from "@base-ui/react/dialog";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { useKeyboardArea } from "@/lib/use-keyboard-inset";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";

function Sheet({ ...props }: SheetPrimitive.Root.Props) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />;
}

function SheetTrigger({ ...props }: SheetPrimitive.Trigger.Props) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}

function SheetClose({ ...props }: SheetPrimitive.Close.Props) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />;
}

function SheetPortal({ ...props }: SheetPrimitive.Portal.Props) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />;
}

function SheetOverlay({ className, ...props }: SheetPrimitive.Backdrop.Props) {
  return (
    <SheetPrimitive.Backdrop
      data-slot="sheet-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-black/25 transition-opacity duration-500 ease-(--ease-drawer) data-ending-style:opacity-0 data-ending-style:duration-300 data-starting-style:opacity-0 supports-backdrop-filter:backdrop-blur-[3px] dark:bg-black/55",
        className,
      )}
      {...props}
    />
  );
}

/**
 * With the on-screen keyboard open, a bottom sheet takes only the room above it: its title stays on the
 * screen and its buttons sit on the keyboard. The padding keeps its background behind the keyboard.
 * It opens with the focus on itself, not on its first field: the keyboard would come up while the sheet is
 * still below the screen, and iOS Safari would push the whole page up to look for the field.
 */
function SheetContent({
  className,
  children,
  side = "right",
  showCloseButton = true,
  style,
  ...props
}: SheetPrimitive.Popup.Props & {
  side?: "top" | "right" | "bottom" | "left";
  showCloseButton?: boolean;
}) {
  const popup = React.useRef<HTMLDivElement>(null);
  const area = useKeyboardArea();
  const keyboard = side === "bottom" ? area : null;
  const height = keyboard?.height;
  const covered = keyboard?.covered;
  React.useEffect(() => {
    if (!height) return;
    // The sheet has just become shorter: the field being typed in may be below its new edge.
    const field = document.activeElement;
    if (field !== popup.current && popup.current?.contains(field))
      field?.scrollIntoView({ block: "nearest" });
  }, [height, covered]);
  return (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Popup
        ref={popup}
        initialFocus={side === "bottom" ? popup : undefined}
        data-slot="sheet-content"
        data-side={side}
        className={cn(
          "fixed z-50 flex flex-col bg-popover bg-clip-padding text-sm text-popover-foreground shadow-(--shadow-float) ring-1 ring-foreground/5 transition-[translate] duration-500 ease-(--ease-drawer) outline-none data-ending-style:duration-300 data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:h-auto data-[side=bottom]:rounded-t-[2rem] data-[side=bottom]:pb-[env(safe-area-inset-bottom)] data-[side=bottom]:data-ending-style:translate-y-full data-[side=bottom]:data-starting-style:translate-y-full data-[side=left]:inset-y-2 data-[side=left]:left-2 data-[side=left]:w-[calc(100%-1rem)] data-[side=left]:rounded-3xl data-[side=left]:data-ending-style:-translate-x-[calc(100%+1rem)] data-[side=left]:data-starting-style:-translate-x-[calc(100%+1rem)] data-[side=right]:inset-y-2 data-[side=right]:right-2 data-[side=right]:w-[calc(100%-1rem)] data-[side=right]:rounded-3xl data-[side=right]:data-ending-style:translate-x-[calc(100%+1rem)] data-[side=right]:data-starting-style:translate-x-[calc(100%+1rem)] data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:h-auto data-[side=top]:rounded-b-[2rem] data-[side=top]:data-ending-style:-translate-y-full data-[side=top]:data-starting-style:-translate-y-full data-[side=left]:sm:max-w-sm data-[side=right]:sm:max-w-sm dark:ring-white/10",
          className,
        )}
        style={
          keyboard
            ? { maxHeight: keyboard.height + keyboard.covered - 8, paddingBottom: keyboard.covered }
            : style
        }
        {...props}
      >
        {side === "bottom" && (
          <div aria-hidden className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-foreground/15" />
        )}
        {children}
        {showCloseButton && (
          <SheetPrimitive.Close
            data-slot="sheet-close"
            render={<Button variant="ghost" className="absolute top-4 right-4" size="icon-sm" />}
          >
            <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
            <span className="sr-only">Close</span>
          </SheetPrimitive.Close>
        )}
      </SheetPrimitive.Popup>
    </SheetPortal>
  );
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="sheet-header" className={cn("flex flex-col gap-1.5 p-6", className)} {...props} />;
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="sheet-footer" className={cn("mt-auto flex flex-col gap-2 p-6", className)} {...props} />
  );
}

function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn("font-heading text-base font-medium text-foreground", className)}
      {...props}
    />
  );
}

function SheetDescription({ className, ...props }: SheetPrimitive.Description.Props) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
};
