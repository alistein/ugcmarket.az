"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Options for a FilterSelect from facet values. */
export const options = (values: readonly string[] | undefined, toLabel: (v: string) => string) =>
  (values ?? []).map((v) => ({ value: v, label: toLabel(v) }));

/**
 * Sheet body that fades in once when the detail query resolves (it replaces the skeleton, so it mounts
 * once per opened id; refetches keep it mounted). The gap matches DetailSheet's scroll column.
 */
export function SheetBody({ children }: { children: ReactNode }) {
  return <div className="flex content-in flex-col gap-[22px]">{children}</div>;
}

/** Small 20px number + 12px label (+ optional line), the 3-up row under a sheet title. */
export function SheetNumber({
  value,
  label: text,
  below,
}: {
  value: ReactNode;
  label: ReactNode;
  below?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-xl leading-[1.2] font-semibold tracking-[-0.02em] tabular-nums max-md:text-lg">
        {value}
      </span>
      <span className="text-xs [overflow-wrap:anywhere] text-muted-foreground">{text}</span>
      {below && <span className="text-xs text-muted-foreground tabular-nums">{below}</span>}
    </div>
  );
}

/** A line with a muted leading icon (contacts, website, city). */
export function IconLine({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className="inline-flex shrink-0 text-muted-foreground [&_svg]:size-4">{icon}</span>
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </span>
  );
}

/**
 * A contact line (phone, e-mail, Instagram, website) whose text is a link. Desktop: same as IconLine.
 * Phones: a 44px row and the whole row is the tap target (the link's ::after covers it).
 */
export function ContactLine({
  icon,
  href,
  external = false,
  onClick,
  className,
  children,
}: {
  icon: ReactNode;
  href: string;
  /** Opens in a new tab (Instagram, website). */
  external?: boolean;
  onClick?: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span className="relative flex min-w-0 items-center gap-2 max-md:min-h-11">
      <span className="inline-flex shrink-0 text-muted-foreground [&_svg]:size-4">{icon}</span>
      <a
        href={href}
        onClick={onClick}
        {...(external && { target: "_blank", rel: "noreferrer noopener" })}
        className={cn(
          "min-w-0 [overflow-wrap:anywhere] hover:underline max-md:after:absolute max-md:after:inset-0 max-md:after:content-['']",
          className,
        )}
      >
        {children}
      </a>
    </span>
  );
}
