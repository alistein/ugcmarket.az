"use client";

import { useCallback, useState } from "react";
import { useIsPhone } from "@/lib/use-is-phone";
import { cn } from "@/lib/utils";

/**
 * Hand-drawn SVG charts from plain arrays (no chart library). Colours are tokens:
 * pass `color="var(--sky-ink)"` or `"var(--chart-4)"`. Every chart is decorative (aria-hidden):
 * the number next to it carries the meaning.
 *
 * Phones: a wide chart scaled down to a 343px screen turns into a thin strip. `phoneHeight` (px) on
 * DotSparkline and LineChart makes the chart fill its container's width at that fixed height, redrawn
 * for the real width (dots stay round, nothing stretches). Desktop ignores it.
 */

/**
 * Width of an element in CSS px, kept current with a ResizeObserver; 0 until measured or when `enabled`
 * is false. Attach `ref` to the element. For feature charts that draw for the real width (DotColumns).
 */
export function useMeasuredWidth<E extends Element>(enabled = true) {
  const [width, setWidth] = useState(0);
  const ref = useCallback(
    (el: E | null) => {
      if (!el || !enabled) return;
      setWidth(Math.round(el.getBoundingClientRect().width));
      const ro = new ResizeObserver(([entry]) => {
        if (entry) setWidth(Math.round(entry.contentRect.width));
      });
      ro.observe(el);
      return () => ro.disconnect();
    },
    [enabled],
  );
  return [ref, enabled ? width : 0] as const;
}

/** Geometry for a chart: the given size on desktop, the container's width × `phoneHeight` on phones. */
function useChartBox(width: number, height: number, phoneHeight: number | undefined) {
  const phone = useIsPhone();
  const fit = phone && phoneHeight != null;
  const [ref, measured] = useMeasuredWidth<SVGSVGElement>(fit);
  return {
    ref,
    fit,
    width: fit && measured > 0 ? measured : width,
    height: fit ? phoneHeight : height,
  };
}

const dot = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

/**
 * Dot matrix: one column per value, filled from the bottom, scaled so the largest value fills `rows`.
 * Defaults = the Overview stat-card sparkline (12 columns × 6 dots, 96×48). Any non-zero value shows ≥1 dot.
 * For the Statistics growth chart use e.g. `rows={8} width={960} height={80}` and let it stretch (`className="w-full h-auto"`).
 */
export function DotSparkline({
  data,
  color,
  rows = 6,
  width: widthProp = 96,
  height: heightProp = 48,
  radius = 2.5,
  fill = false,
  phoneHeight,
  className,
}: {
  data: number[];
  color: string;
  rows?: number;
  width?: number;
  height?: number;
  radius?: number;
  /** Overview only: the coloured dots fill up from the bottom once, on mount (`dots-fill-y`). */
  fill?: boolean;
  /** Phones: fill the container's width at this height in px (see the file comment). */
  phoneHeight?: number;
  className?: string;
}) {
  const { ref, fit, width, height } = useChartBox(widthProp, heightProp, phoneHeight);
  const cols = Math.max(1, data.length);
  const stepX = width / cols;
  const stepY = height / rows;
  const max = Math.max(0, ...data);
  let filled = "";
  let muted = "";
  data.forEach((v, c) => {
    const on = max > 0 ? (v > 0 ? Math.max(1, Math.round((v / max) * rows)) : 0) : 0;
    for (let r = 0; r < rows; r++) {
      const d = dot(stepX * (c + 0.5), height - stepY * (r + 0.5), radius);
      if (r < on) filled += d;
      // With `fill` the grey dot stays under the coloured one, so the fill reveals over a full grid.
      if (r >= on || fill) muted += d;
    }
  });
  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      aria-hidden="true"
      preserveAspectRatio="xMidYMid meet"
      className={cn("shrink-0", className, fit && "block w-full")}
      style={fit ? { height } : undefined}
    >
      <path d={muted} style={{ fill: "var(--border)" }} />
      <path d={filled} className={cn(fill && "dots-fill-y")} style={{ fill: color }} />
    </svg>
  );
}

/**
 * One row of dots, `value / max` filled from the left (Overview "Hədəflər" progress).
 * Reaching the target switches to `metColor` (mint by default).
 */
export function DotBars({
  value,
  max,
  dots = 40,
  color = "var(--chart-1)",
  metColor = "var(--mint-ink)",
  fill = false,
  className,
}: {
  value: number;
  max: number;
  dots?: number;
  color?: string;
  metColor?: string;
  /** Overview only: the coloured dots fill in from the left once, on mount (`dots-fill-x`). */
  fill?: boolean;
  className?: string;
}) {
  const ratio = max > 0 ? value / max : 0;
  const on = Math.round(Math.min(1, Math.max(0, ratio)) * dots);
  let filled = "";
  let muted = "";
  for (let i = 0; i < dots; i++) {
    const d = dot(4 + i * 8, 4, 2.5);
    if (i < on) filled += d;
    if (i >= on || fill) muted += d;
  }
  const width = dots * 8;
  return (
    <svg
      viewBox={`0 0 ${width} 8`}
      width={width}
      height={8}
      aria-hidden="true"
      preserveAspectRatio="xMinYMid meet"
      className={cn("block h-auto w-full", className)}
      style={{ maxWidth: width }}
    >
      <path d={muted} style={{ fill: "var(--border)" }} />
      <path
        d={filled}
        className={cn(fill && "dots-fill-x")}
        style={{ fill: ratio >= 1 ? metColor : color }}
      />
    </svg>
  );
}

/** Line + soft area + points, one series (Statistics growth, line mode). Stretches to its container width. */
export function LineChart({
  data,
  color,
  width: widthProp = 960,
  height: heightProp = 80,
  phoneHeight,
  className,
}: {
  data: number[];
  color: string;
  width?: number;
  height?: number;
  /** Phones: fill the container's width at this height in px (see the file comment). */
  phoneHeight?: number;
  className?: string;
}) {
  const { ref, fit, width, height } = useChartBox(widthProp, heightProp, phoneHeight);
  const n = Math.max(1, data.length);
  const slot = width / n;
  const max = Math.max(1, ...data);
  const base = height - 2;
  const pts = data.map((v, i) => [(i + 0.5) * slot, base - 2 - (v / max) * (height - 14)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`).join("");
  const area = pts.length
    ? `${line}L${pts[pts.length - 1]![0].toFixed(2)} ${base}L${pts[0]![0].toFixed(2)} ${base}Z`
    : "";
  const points = pts.map(([x, y]) => dot(x, y, 3)).join("");
  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      aria-hidden="true"
      preserveAspectRatio="xMidYMid meet"
      className={cn("block h-auto w-full overflow-visible", className)}
      style={fit ? { height } : undefined}
    >
      <path
        d={`M0 ${base}H${width}`}
        style={{ fill: "none", stroke: "var(--border)", strokeWidth: 1 }}
        vectorEffect="non-scaling-stroke"
      />
      <path d={area} style={{ fill: color, opacity: 0.1 }} />
      <path
        d={line}
        style={{
          fill: "none",
          stroke: color,
          strokeWidth: 2,
          strokeLinejoin: "round",
          strokeLinecap: "round",
        }}
        vectorEffect="non-scaling-stroke"
      />
      <path d={points} style={{ fill: color }} />
    </svg>
  );
}
