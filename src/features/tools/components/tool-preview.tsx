import type { ToolKey } from "../tools";

/**
 * Small faux previews of each tool for the /tools cards (decorative, aria-hidden). Only numbers
 * and skeleton lines, so they need no translation. Static: no motion.
 */
const line = "h-2 rounded-full bg-foreground/10";
const paper = "rounded-xl bg-card shadow-(--shadow-soft) ring-1 ring-foreground/[0.05]";

function Price() {
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex gap-1 rounded-full bg-card p-1 shadow-(--shadow-soft)">
        {["<5K", "5K–20K", "20K–50K"].map((l, i) => (
          <span
            key={l}
            className={
              i === 1
                ? "rounded-full bg-foreground px-3 py-1 text-xs font-medium text-background tabular-nums"
                : "rounded-full px-3 py-1 text-xs text-muted-foreground tabular-nums"
            }
          >
            {l}
          </span>
        ))}
      </div>
      <span className="font-heading text-4xl font-semibold tracking-[-0.04em] tabular-nums sm:text-5xl">
        80–150 AZN
      </span>
    </div>
  );
}

function MediaKit() {
  return (
    <div className={`${paper} flex aspect-[4/5] w-32 flex-col p-3.5`}>
      <div className={`${line} w-10 bg-foreground/15`} />
      <div className="mt-2.5 h-3 w-20 rounded-full bg-foreground/80" />
      <div className="mt-4 text-lg leading-none font-semibold tracking-[-0.03em] tabular-nums">18 340</div>
      <div className="mt-auto space-y-2">
        {["120", "40"].map((p) => (
          <div key={p} className="flex items-center justify-between border-t border-border/70 pt-2">
            <div className={`${line} w-8`} />
            <span className="text-xs font-semibold tabular-nums">{p} AZN</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Agreement() {
  return (
    <div className={`${paper} flex aspect-[3/4] w-32 flex-col p-3.5`}>
      <div className="mx-auto h-2.5 w-16 rounded-full bg-foreground/70" />
      <div className="mt-3.5 space-y-1.5">
        {[100, 85, 92, 60, 88, 70].map((w, i) => (
          <div key={i} className={line} style={{ width: `${w}%` }} />
        ))}
      </div>
      <div className="mt-auto flex justify-between gap-3">
        <div className="h-px flex-1 bg-foreground/40" />
        <div className="h-px flex-1 bg-foreground/40" />
      </div>
    </div>
  );
}

function Brief() {
  return (
    <div className={`${paper} w-44 space-y-2.5 p-3.5`}>
      {[70, 90, 55, 80].map((w, i) => (
        <div key={i} className="space-y-1.5">
          <div className="h-2 w-10 rounded-full bg-foreground/30" />
          <div className={line} style={{ width: `${w}%` }} />
        </div>
      ))}
    </div>
  );
}

function Sizes() {
  return (
    <div className="flex items-end gap-3">
      {[
        { r: "9:16", w: 9, h: 16, rem: 6.5 },
        { r: "4:5", w: 4, h: 5, rem: 4.6 },
        { r: "1:1", w: 1, h: 1, rem: 3.7 },
      ].map((f) => (
        <div key={f.r} className="flex flex-col items-center gap-2">
          <div
            className="rounded-lg bg-card shadow-(--shadow-soft) ring-1 ring-foreground/[0.06]"
            style={{ aspectRatio: `${f.w} / ${f.h}`, height: `${f.rem}rem` }}
          />
          <span className="text-xs text-muted-foreground tabular-nums">{f.r}</span>
        </div>
      ))}
    </div>
  );
}

const PREVIEWS: Record<ToolKey, () => React.JSX.Element> = {
  priceCalculator: Price,
  mediaKit: MediaKit,
  agreement: Agreement,
  brief: Brief,
  sizes: Sizes,
};

export function ToolPreview({ tool }: { tool: ToolKey }) {
  const P = PREVIEWS[tool];
  return (
    <div
      aria-hidden
      className="flex h-52 items-center justify-center overflow-hidden bg-muted/70 select-none sm:h-56"
    >
      <P />
    </div>
  );
}
