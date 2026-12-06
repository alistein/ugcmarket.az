"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type StatusTone = "mint" | "sun" | "rose" | "sky" | "secondary";

const TONE: Record<StatusTone, string> = {
  mint: "bg-mint text-mint-ink",
  sun: "bg-sun text-sun-ink",
  rose: "bg-rose text-rose-ink",
  sky: "bg-sky text-sky-ink",
  secondary: "bg-secondary text-muted-foreground",
};

/**
 * Status pill with a dot. Tones (design rules): mint = approved / published / active,
 * sun = pending, rose = rejected / blocked, sky = informational (e-mail, edit), secondary = draft / paused / closed.
 */
export function StatusPill({
  tone,
  children,
  size = "md",
  className,
}: {
  tone: StatusTone;
  children: ReactNode;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full text-xs font-medium whitespace-nowrap",
        size === "md" ? "h-6 px-2.5" : "h-[22px] px-[9px]",
        TONE[tone],
        className,
      )}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}

/** The usual status → tone mapping, shared so every screen colours statuses the same way. */
export const statusTone: Record<string, StatusTone> = {
  approved: "mint",
  published: "mint",
  active: "mint",
  pending: "sun",
  pending_review: "sun",
  rejected: "rose",
  blocked: "rose",
  draft: "secondary",
  paused: "secondary",
  closed: "secondary",
};
