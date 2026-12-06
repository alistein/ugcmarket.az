"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  const vv = window.visualViewport;
  if (!vv) return () => undefined;
  vv.addEventListener("resize", onChange);
  vv.addEventListener("scroll", onChange);
  return () => {
    vv.removeEventListener("resize", onChange);
    vv.removeEventListener("scroll", onChange);
  };
}

function read() {
  const vv = window.visualViewport;
  if (!vv) return 0;
  const inset = Math.round(window.innerHeight - vv.height - vv.offsetTop);
  // Below 60px it is browser chrome moving, not a keyboard.
  return inset > 60 ? inset : 0;
}

/**
 * Pixels the on-screen keyboard covers at the bottom of the layout viewport (0 when closed).
 * iOS Safari overlays the keyboard without shrinking `dvh`, so a `bottom: 0` element sits under it;
 * lift it by this much. Chrome on Android resizes the viewport instead and this stays 0.
 */
export function useKeyboardInset(): number {
  return useSyncExternalStore(subscribe, read, () => 0);
}
