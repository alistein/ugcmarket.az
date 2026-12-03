"use client";

import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { cn } from "cn";

/**
 * On/off for a setting that applies right away or on submit. Thumb slides 160ms ease-out
 * (a press-sized move); track color uses the default ease.
 */
function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "relative inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full bg-muted p-0.5 shadow-[inset_0_0_0_1px_var(--color-border)] transition-[background-color] duration-150 outline-none",
        "focus-visible:ring-3 focus-visible:ring-primary/30 data-checked:bg-primary data-checked:shadow-none",
        "data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="block size-5 rounded-full bg-background shadow-(--shadow-raised) transition-[translate] duration-160 ease-out data-checked:translate-x-4"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
