"use client";

import { useLayoutEffect, useRef } from "react";
import { formatNumber } from "./format";

/** Same length as the dot fill (`dots-fill-x` / `dots-fill-y` in globals.css), so number and dots land together. */
const DURATION = 900;
/** easeOutQuint: the polynomial form of `--ease-out` cubic-bezier(0.23, 1, 0.32, 1). */
const easeOut = (t: number) => 1 - (1 - t) ** 5;

/**
 * A number that counts up from 0 once, when it mounts (Overview stat cards and "Hədəflər", founders 2026-12-02).
 * Later changes of `value` (polling) show at once, with no animation. Reduced motion: no counting.
 * Writes the text node directly, so nothing re-renders per frame. Use it inside `tabular-nums`.
 */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const latest = useRef(value);
  useLayoutEffect(() => {
    latest.current = value;
  }, [value]);

  useLayoutEffect(() => {
    const node = ref.current?.firstChild;
    const to = latest.current;
    if (!node || to === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    node.nodeValue = formatNumber(0);
    let frame = 0;
    let start: number | undefined;
    const tick = (now: number) => {
      start ??= now;
      const t = Math.min(1, (now - start) / DURATION);
      // If the value changed meanwhile, finish on the new one.
      node.nodeValue = formatNumber(t < 1 ? Math.round(to * easeOut(t)) : latest.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      node.nodeValue = formatNumber(latest.current);
    };
  }, []);

  return (
    <span ref={ref} className={className}>
      {formatNumber(value)}
    </span>
  );
}
