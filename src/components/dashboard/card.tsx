"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The admin card: white on the canvas, 22px radius, almost no shadow (1-2px at 4% + hairline).
 * `title` renders the 18px bold card heading with `actions` on its right. Use `padding="table"` around a
 * DataTable (its header band sits at the card's top edge) and `padding="none"` when the content brings its own.
 * Not the kit's ui/card: admin screens use this one. Phones: 16px side padding.
 */
export function Card({
  title,
  titleId,
  actions,
  padding = "default",
  className,
  children,
  as: Tag = "section",
  ...rest
}: {
  title?: ReactNode;
  /** id for aria-labelledby (set automatically on the heading). */
  titleId?: string;
  actions?: ReactNode;
  padding?: "default" | "table" | "none";
  className?: string;
  children?: ReactNode;
  as?: "section" | "article" | "div";
} & Omit<React.HTMLAttributes<HTMLElement>, "title">) {
  return (
    <Tag
      aria-labelledby={title && titleId ? titleId : undefined}
      className={cn(
        "flex min-w-0 flex-col gap-3 rounded-[22px] bg-card shadow-card",
        padding === "default" && "px-6 pt-5 pb-[22px] max-md:px-4 max-md:pt-4 max-md:pb-[18px]",
        padding === "table" && "overflow-hidden px-6 pt-0 pb-1.5 max-md:px-4 max-md:pt-2 max-md:pb-2",
        className,
      )}
      {...rest}
    >
      {(title || actions) && (
        <div className="flex min-h-6 items-center justify-between gap-3">
          {title && (
            <h2 id={titleId} className="m-0 text-lg font-bold tracking-[-0.02em]">
              {title}
            </h2>
          )}
          {actions}
        </div>
      )}
      {children}
    </Tag>
  );
}
