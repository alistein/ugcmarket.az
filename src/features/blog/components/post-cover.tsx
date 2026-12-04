import { HugeiconsIcon } from "@hugeicons/react";
import { cn } from "@/lib/utils";
import { type CoverTone, DEFAULT_COVER, POST_COVERS } from "../covers";

const TONE: Record<CoverTone, { bg: string; ink: string }> = {
  brand: { bg: "bg-brand-soft", ink: "text-brand-ink" },
  sun: { bg: "bg-sun", ink: "text-sun-ink" },
  mint: { bg: "bg-mint", ink: "text-mint-ink" },
  sky: { bg: "bg-sky", ink: "text-sky-ink" },
  rose: { bg: "bg-rose", ink: "text-rose-ink" },
};

/**
 * An article's banner: joy-tint panel, a dot grid, the topic icon on a raised tile and two chips
 * floating around it. Sized by its container (cqw), so the same art works as a card thumbnail and
 * as the article header. Decorative: the title next to it carries the meaning.
 */
export function PostCover({ id, className }: { id: string; className?: string }) {
  const cover = POST_COVERS[id] ?? DEFAULT_COVER;
  const tone = TONE[cover.tone];
  const chip =
    "absolute rounded-full bg-card px-[max(0.625rem,2.2cqw)] py-[max(0.25rem,0.9cqw)] text-[max(12px,2.8cqw)] font-medium whitespace-nowrap tabular-nums text-foreground shadow-(--shadow-raised)";
  return (
    <div
      aria-hidden
      className={cn(
        "@container relative isolate aspect-[16/9] overflow-hidden select-none",
        tone.bg,
        className,
      )}
    >
      <div
        className={cn(
          "absolute inset-0 -z-10 [background-image:radial-gradient(currentColor_1px,transparent_1px)] [background-size:max(14px,3.2cqw)_max(14px,3.2cqw)] opacity-[0.14]",
          tone.ink,
        )}
      />
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="flex [aspect-ratio:1] size-[30cqw] max-h-[52%] max-w-[52%] items-center justify-center rounded-[28%] bg-card shadow-(--shadow-float)">
          <HugeiconsIcon icon={cover.icon} strokeWidth={1.6} className={cn("size-[46%]", tone.ink)} />
        </div>
      </div>
      <span className={cn(chip, "top-[16%] left-[12%] -rotate-6")}>{cover.chips[0]}</span>
      <span className={cn(chip, "right-[11%] bottom-[16%] rotate-3")}>{cover.chips[1]}</span>
    </div>
  );
}
