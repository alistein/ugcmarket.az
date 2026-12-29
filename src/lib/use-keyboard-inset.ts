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

/** Height of the part of the screen above the keyboard, 0 while the keyboard is closed. */
function readHeight() {
  const vv = window.visualViewport;
  // Pinch-zoomed: the visible part is small for another reason.
  if (!vv || vv.scale > 1.01) return 0;
  return window.innerHeight - vv.height > 60 ? Math.round(vv.height) : 0;
}

function readCovered() {
  const vv = window.visualViewport;
  return vv ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
}

/**
 * The room left above the on-screen keyboard, or null while it is closed: `height` is what is visible and
 * `covered` the pixels under it, up to the bottom of the layout viewport. Unlike `useKeyboardInset` it also
 * works after iOS Safari has panned the page up to show a field: `covered` is then 0, but a tall `bottom: 0`
 * element still has to shrink to `height`, or its top is off the screen.
 */
export function useKeyboardArea(): { height: number; covered: number } | null {
  const height = useSyncExternalStore(subscribe, readHeight, () => 0);
  const covered = useSyncExternalStore(subscribe, readCovered, () => 0);
  return height ? { height, covered } : null;
}
