import { cn } from "@/lib/utils";
import { toolCard } from "./tool-shell";

export type SizeItem = {
  key: string;
  name: string;
  size: string;
  ratio: string;
  /** Frame proportions (width / height) for the little preview. */
  w: number;
  h: number;
  /** Safe zone (% of height kept clear at the top and bottom), drawn striped; the notes say it in words. */
  safe?: { top: number; bottom: number };
  notes: string[];
};

/** Instagram size guide: one card per format with a to-scale frame. Server-rendered and static. */
export function SizeGuide({ items }: { items: SizeItem[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {items.map((i) => (
        <li key={i.key} className={cn(toolCard, "flex gap-5 p-5 sm:p-6")}>
          <div className="flex w-20 shrink-0 items-start justify-center sm:w-24">
            <div
              aria-hidden
              className="relative overflow-hidden rounded-lg bg-muted ring-1 ring-foreground/[0.08]"
              style={{
                aspectRatio: `${i.w} / ${i.h}`,
                ...(i.w > i.h ? { width: "100%" } : { height: "7rem" }),
              }}
            >
              {i.safe && (
                <>
                  <div
                    className="absolute inset-x-0 top-0 bg-[repeating-linear-gradient(135deg,color-mix(in_oklch,var(--primary)_22%,transparent)_0_3px,transparent_3px_7px)]"
                    style={{ height: `${i.safe.top}%` }}
                  />
                  <div
                    className="absolute inset-x-0 bottom-0 bg-[repeating-linear-gradient(135deg,color-mix(in_oklch,var(--primary)_22%,transparent)_0_3px,transparent_3px_7px)]"
                    style={{ height: `${i.safe.bottom}%` }}
                  />
                </>
              )}
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-heading text-xl font-semibold tracking-[-0.02em]">{i.name}</h2>
            <p className="mt-1 font-heading text-2xl font-semibold tracking-[-0.03em] tabular-nums">
              {i.size}
            </p>
            <p className="text-sm text-muted-foreground tabular-nums">{i.ratio}</p>
            <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
              {i.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ul>
  );
}
