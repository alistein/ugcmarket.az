"use client";

import { InstagramIcon, QuoteDownIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { NamedAvatar } from "@/components/shared/named-avatar";
import { cn } from "@/lib/utils";

type Quote = {
  kind?: "quote";
  quote: string;
  name: string;
  /** Creators: Instagram handle and followers. */
  handle?: string;
  followers?: number;
  /** Brands: the person's role and the brand, instead of a handle. */
  role?: string;
  /** Square photo in public/testimonials; initials when missing. */
  avatar?: string;
};

/** A photo card with a headline over it (a case story). */
type Media = { kind: "media"; title: string; name: string; image?: string };

type Item = Quote | Media;

/** "16.7K": short enough for one line; the full count is read out. */
const COMPACT = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/*
 * Only real quotes, with the person's permission, go to production (landing.testimonials.items).
 * The made-up samples (landing.testimonials.samples) show the layout full, on the dev server only:
 * a made-up review on a live marketplace would mislead visitors (founders, 2026-12-09).
 */
const SAMPLES = process.env.NODE_ENV !== "production";

/** Sample faces are drawn illustrations, never photos of real people. */
const sampleAvatar = (name: string) =>
  `https://api.dicebear.com/9.x/notionists/svg?backgroundColor=transparent&seed=${encodeURIComponent(name)}`;

const CORNER = "[corner-shape:squircle] rounded-[2rem] supports-[corner-shape:squircle]:rounded-[2.75rem]";

/**
 * Landing: what brands and creators say, after "who it's for" (founders' reference, 2026-12-09).
 * Three columns of cards of different heights (the side ones start lower), photo cards among
 * them. Phones and tablets: one column in the list's own order.
 */
export function Testimonials() {
  const t = useTranslations("landing.testimonials");
  const real = t.raw("items") as Quote[];
  const samples = SAMPLES ? (t.raw("samples") as Item[]) : [];
  // The real quote takes the top of the middle column; samples fill around it.
  const items: Item[] = samples.length ? [samples[0], ...real, ...samples.slice(1)] : real;

  if (items.length === 0) return null;
  const columns = [0, 1, 2].map((c) => items.map((x, i) => ({ x, i })).filter(({ i }) => i % 3 === c));

  return (
    <section className="mx-auto max-w-6xl px-4 py-16">
      <div className="mb-12 space-y-4 text-center">
        <span className="inline-flex h-7 items-center rounded-full bg-card px-3 text-xs font-medium text-muted-foreground shadow-(--shadow-soft) ring-1 ring-foreground/[0.05]">
          {t("label")}
        </span>
        <h2 className="font-heading text-4xl leading-[1.05] font-semibold tracking-[-0.035em] text-balance sm:text-5xl">
          {t("title")}
        </h2>
      </div>

      <ul
        className={cn(
          "mx-auto flex max-w-xl flex-col gap-4",
          // From desktop up: three columns when there are enough cards for them.
          items.length >= 3 && "lg:grid lg:max-w-none lg:grid-cols-3 lg:items-start",
        )}
      >
        {columns.map((col, c) => (
          // On smaller screens the column boxes vanish and the cards follow the list's order.
          <li key={c} className={cn("contents lg:flex lg:flex-col lg:gap-4", c !== 1 && "lg:mt-12")}>
            <ul className="contents">
              {col.map(({ x, i }) => (
                <li key={i} style={{ order: i }} className="lg:order-none">
                  {x.kind === "media" ? <MediaCard x={x} /> : <QuoteCard x={x} sample={!real.includes(x)} />}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}

function QuoteCard({ x, sample }: { x: Quote; sample: boolean }) {
  const t = useTranslations("landing.testimonials");
  return (
    <figure className={cn("bg-card p-6 shadow-(--shadow-soft) ring-1 ring-foreground/[0.05] sm:p-7", CORNER)}>
      <div className="flex items-start justify-between gap-4">
        <NamedAvatar
          name={x.name}
          src={x.avatar ?? (sample ? sampleAvatar(x.name) : undefined)}
          className="size-12"
        />
        <HugeiconsIcon
          icon={QuoteDownIcon}
          strokeWidth={3}
          // Free Hugeicons are outline only: fill the heads (odd paths) for a bold mark.
          className="size-7 text-foreground opacity-15 [&_path:nth-child(odd)]:fill-current"
        />
      </div>
      <figcaption className="mt-4 min-w-0">
        <span className="block truncate text-[15px] font-semibold">{x.name}</span>
        {x.followers != null ? (
          <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[13px]">
            <span className="truncate text-muted-foreground">{x.handle}</span>
            {/* Coral on purpose: the follower count is what a brand looks for (founders, 2026-12-09). */}
            <span
              aria-hidden
              className="flex shrink-0 items-center gap-1 font-medium text-primary tabular-nums"
            >
              <HugeiconsIcon icon={InstagramIcon} strokeWidth={2} className="size-3.5" />
              {COMPACT.format(x.followers)} {t("followersWord")}
            </span>
            <span className="sr-only">{t("followers", { count: x.followers })}</span>
          </span>
        ) : (
          <span className="mt-0.5 block text-[13px] text-muted-foreground">{x.role}</span>
        )}
      </figcaption>
      <blockquote className="mt-4">
        <p className="text-[15px] leading-relaxed text-pretty text-foreground/80">{x.quote}</p>
      </blockquote>
    </figure>
  );
}

function MediaCard({ x }: { x: Media }) {
  return (
    <figure className={cn("relative aspect-[4/5] overflow-hidden bg-brand-soft", CORNER)}>
      {x.image && (
        // eslint-disable-next-line @next/next/no-img-element -- a local photo, already sized
        <img src={x.image} alt="" className="absolute inset-0 size-full object-cover" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
      <figcaption className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-7">
        <span className="block text-sm font-medium opacity-80">{x.name}</span>
        <span className="mt-1 block text-2xl leading-tight font-semibold tracking-[-0.02em] text-balance">
          {x.title}
        </span>
      </figcaption>
    </figure>
  );
}
