"use client";

import { useRef } from "react";
import { useIsPhone } from "@/lib/use-is-phone";

/**
 * System back closes the DetailSheet on phones (ported from the admin panel).
 *
 * Desktop: `?open=` is set with a replace and closing replaces again. On a phone the sheet is a
 * full-screen page, so opening pushes a history entry and closing goes back to the one underneath; the
 * back gesture then closes it too.
 *
 *   const sheet = useSheetHistory();
 *   onRowClick={(r) => { sheet.opened(); set({ open: r.id }, { history: sheet.history }); }}
 *   <XSheet id={search.open} onClose={() => sheet.close(() => set({ open: undefined }))} />
 *
 * `close(fallback)` goes back when this page pushed the entry, otherwise it runs `fallback` (desktop, a
 * deep link, a reload). Moving to another row while the sheet stays open keeps a replace, so one back
 * still closes it.
 */
export function useSheetHistory() {
  const phone = useIsPhone();
  // Whether the current sheet was opened by a push from this page (not a deep link or a reload).
  const pushed = useRef(false);
  return {
    history: phone ? ("push" as const) : ("replace" as const),
    opened() {
      pushed.current = phone;
    },
    close(fallback: () => void) {
      if (pushed.current) {
        pushed.current = false;
        window.history.back();
      } else fallback();
    },
  };
}
