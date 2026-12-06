"use client";

import { useSyncExternalStore } from "react";

/** Phone layout: below Tailwind's `md` (768px). Keep in step with `max-md:` / `md:` classes. */
const QUERY = "(max-width: 767.98px)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/**
 * True below 768px. Use it only where the phone layout renders different elements (table vs list rows,
 * side sheet vs full-screen page). For spacing, sizes and show/hide prefer `max-md:` / `md:` classes.
 */
export function useIsPhone(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
