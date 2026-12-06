"use client";

import { useState, type ReactNode } from "react";
import { useT } from "./i18n";
import { formatNumber } from "./format";
import { cn } from "@/lib/utils";

/**
 * Floating bar for table checkboxes: "N seçilib", the bulk actions and a clear text button.
 * Fixed at the bottom so the table never jumps.
 *
 * Preferred: render it always and let it hide itself at 0, so it can leave the way it came in:
 *
 *   <SelectionBar count={selected.length} onClear={clear}>…buttons…</SelectionBar>
 *
 * Rendering it only while something is selected (`{n > 0 && <SelectionBar … />}`) still works: it rises in,
 * but disappears without an exit.
 *
 * Phones (below 768px): renders nothing (no checkboxes there; DataTable hides them too).
 *
 * Motion: rises 12px + fades in, 200ms ease-out (`@starting-style` on mount, a transition otherwise, so a
 * quick clear-then-select retargets instead of restarting); leaves along the same path in 150ms.
 */
export function SelectionBar({
  count,
  onClear,
  children,
}: {
  count: number;
  onClear: () => void;
  children?: ReactNode;
}) {
  const { t } = useT();
  const open = count > 0;
  // While it fades out at 0, keep showing the last count instead of "0 seçilib".
  const [shown, setShown] = useState(count);
  if (open && count !== shown) setShown(count);
  return (
    <div
      role="region"
      aria-label={t("common.selection")}
      inert={!open}
      className={cn(
        "fixed bottom-6 left-1/2 z-30 flex h-12 max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-3 rounded-full bg-card pr-4 pl-5 text-sm shadow-(--shadow-float) max-md:hidden",
        "transition-[opacity,translate] ease-out starting:translate-y-3 starting:opacity-0",
        open ? "duration-200" : "pointer-events-none translate-y-3 opacity-0 duration-150",
      )}
    >
      <span className="font-medium whitespace-nowrap tabular-nums">
        {t("common.selected", { n: formatNumber(open ? count : shown) })}
      </span>
      {children}
      <button
        type="button"
        onClick={onClear}
        className="h-9 press px-1 text-[13px] font-medium whitespace-nowrap text-muted-foreground hover:text-foreground"
      >
        {t("common.clear")}
      </button>
    </div>
  );
}
