"use client";

import { ArrowLeft01Icon, ArrowRight01Icon, InstagramIcon, QuoteDownIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import * as React from "react";
import { useTranslations } from "next-intl";
import { NamedAvatar } from "@/components/shared/named-avatar";
import { cn } from "@/lib/utils";

type Testimonial = {
  quote: string;
  name: string;
  handle: string;
  followers: number;
  /** Square photo in public/testimonials; initials when missing. */
  avatar?: string;
};

/** "16.7K": short enough to sit after the handle; the full count is read out. */
const COMPACT = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/*
 * Only real quotes, with the person's permission, go in messages (landing.testimonials.items).
 * A made-up review on a live marketplace would mislead visitors. First one: Ayan Zada (2026-12-09).
 */

/** Squircle corners, the same as the creator card (creator-card.tsx). */
const CORNER = "[corner-shape:squircle] rounded-[2.75rem] supports-[corner-shape:squircle]:rounded-[3.5rem]";

/**
 * Landing: what brands and creators say, after "who it's for" (founders' reference, 2026-12-09).
 * A deck: the quote on a white card, two tilted cards behind it. With more than one quote the
 * dots switch the front card.
 */
export function Testimonials() {
  const t = useTranslations("landing.testimonials");
  const items = t.raw("items") as Testimonial[];
  const [index, setIndex] = React.useState(0);

  if (items.length === 0) return null;
  const x = items[Math.min(index, items.length - 1)];
  const single = items.length < 2;
  // Wraps around: after the last quote comes the first.
  const go = (dir: 1 | -1) => setIndex((i) => (i + dir + items.length) % items.length);
  const arrow = (dir: 1 | -1, className?: string) => (
    <button
      type="button"
      aria-label={t(dir === 1 ? "next" : "prev")}
      disabled={single}
      onClick={() => go(dir)}
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-full bg-card text-foreground shadow-(--shadow-raised) ring-1 ring-foreground/[0.05] outline-none [transition:scale_160ms_var(--ease-out),opacity_150ms_ease] focus-visible:ring-4 focus-visible:ring-ring/25 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40",
        className,
      )}
    >
      <HugeiconsIcon
        icon={dir === 1 ? ArrowRight01Icon : ArrowLeft01Icon}
        strokeWidth={2}
        className="size-5"
      />
    </button>
  );

  return (
    <section className="mx-auto max-w-6xl overflow-x-clip px-4 py-16">
      <div className="mb-14 space-y-4 text-center">
        <span className="inline-flex h-7 items-center rounded-full bg-card px-3 text-xs font-medium text-muted-foreground shadow-(--shadow-soft) ring-1 ring-foreground/[0.05]">
          {t("label")}
        </span>
        <h2 className="font-heading text-4xl leading-[1.05] font-semibold tracking-[-0.035em] text-balance sm:text-5xl">
          {t("title")}
        </h2>
      </div>

      <div className="relative">
        {/* From 768px up the arrows sit on the edges of the landing column; phones get them below. */}
        {arrow(-1, "absolute top-1/2 left-0 z-10 -translate-y-1/2 max-md:hidden")}
        {arrow(1, "absolute top-1/2 right-0 z-10 -translate-y-1/2 max-md:hidden")}
        <div className="relative mx-auto max-w-2xl px-2 sm:px-0">
          {/* The deck behind: one tinted card tilted left, one white card tilted right. */}
          <div
            aria-hidden
            className={cn(
              "absolute inset-0 -translate-x-3 -rotate-[5deg] bg-brand-soft shadow-(--shadow-soft) sm:-translate-x-8",
              CORNER,
            )}
          />
          <div
            aria-hidden
            className={cn(
              "absolute inset-0 translate-x-2 translate-y-2 rotate-[3deg] bg-card shadow-(--shadow-soft) ring-1 ring-foreground/[0.05] sm:translate-x-5",
              CORNER,
            )}
          />

          <figure
            className={cn(
              "relative bg-card p-7 shadow-(--shadow-raised) ring-1 ring-foreground/[0.05] max-sm:px-6 sm:p-12",
              CORNER,
            )}
          >
            <HugeiconsIcon
              icon={QuoteDownIcon}
              strokeWidth={3}
              // Free Hugeicons are outline only: fill the heads (odd paths) for a bold mark.
              className="size-8 text-primary opacity-30 [&_path:nth-child(odd)]:fill-current"
            />
            <blockquote className="mt-5">
              <p className="text-lg leading-relaxed text-pretty">{x.quote}</p>
            </blockquote>
            <figcaption className="mt-8 flex min-w-0 items-center gap-3">
              <NamedAvatar name={x.name} src={x.avatar} className="size-11" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{x.name}</span>
                <span className="block truncate text-[13px] text-muted-foreground">{x.handle}</span>
              </span>
              {/* Coral on purpose: the follower count is what a brand looks for (founders, 2026-12-09). */}
              {/* Phones stack number and word, so the handle keeps its room. */}
              <span className="flex shrink-0 flex-col items-end text-[13px] font-medium text-primary sm:flex-row sm:items-center sm:gap-1">
                <span aria-hidden className="flex items-center gap-1 tabular-nums">
                  <HugeiconsIcon icon={InstagramIcon} strokeWidth={2} className="size-3.5" />
                  {COMPACT.format(x.followers)}
                </span>
                <span aria-hidden>{t("followersWord")}</span>
                <span className="sr-only">{t("followers", { count: x.followers })}</span>
              </span>
            </figcaption>
          </figure>
        </div>
      </div>

      <div className={cn("mt-10 flex items-center justify-center gap-4", single && "md:hidden")}>
        {arrow(-1, "md:hidden")}
        {!single && (
          <div className="flex gap-2">
            {items.map((item, i) => (
              <button
                key={item.handle}
                type="button"
                aria-label={item.name}
                aria-current={i === index}
                onClick={() => setIndex(i)}
                className={cn(
                  "size-2 rounded-full outline-none [transition:background-color_150ms_ease] focus-visible:ring-4 focus-visible:ring-ring/25",
                  i === index ? "bg-foreground" : "bg-foreground/15 hover:bg-foreground/30",
                )}
              />
            ))}
          </div>
        )}
        {arrow(1, "md:hidden")}
      </div>
    </section>
  );
}
