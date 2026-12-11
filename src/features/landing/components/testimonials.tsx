"use client";

import { InstagramIcon, QuoteDownIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type * as React from "react";
import { useTranslations } from "next-intl";
import { NamedAvatar } from "@/components/shared/named-avatar";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type Quote = {
  kind?: "quote";
  quote: string;
  name: string;
  /** Who is speaking: a creator or someone from a brand. */
  type?: "creator" | "brand";
  /** Their page on the platform: the creator's handle or the brand's slug. No link when missing. */
  profile?: string;
  /** Creators: Instagram handle and followers. */
  handle?: string;
  followers?: number;
  /** Brands: the person's role and the brand, instead of a handle. */
  role?: string;
  /** Square photo in public/testimonials; initials when missing. */
  avatar?: string;
  /** A large photo (800px): the card becomes a photo card, the words over a dark fade at the bottom. */
  cover?: string;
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
  // Samples only while there are too few real quotes to fill the three columns.
  const samples = SAMPLES && real.length < 3 ? (t.raw("samples") as Item[]) : [];
  const items: Item[] = samples.length ? [samples[0], ...real, ...samples.slice(1)] : real;

  if (items.length === 0) return null;
  const columns = balance(items);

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

/**
 * Rough card height in px at the three-column width: a card is as tall as its full quote (~360px,
 * 15px text: about 40 characters a 24px line), plus the photo above it.
 */
const estimate = (x: Item) =>
  x.kind === "media" ? 450 : (x.cover || x.avatar ? 280 : 182) + Math.ceil(x.quote.length / 40) * 24;

/**
 * Quotes differ a lot in length, so the cards are split over the three columns so that the
 * columns end as close to one line as possible (the side ones start 48px lower, lg:mt-12).
 * Each column keeps the list's order; phones show the plain list order.
 * Up to 10 cards: every split is tried (3^10 ≈ 59k, instant). More: longest card first into the
 * shortest column.
 */
function balance(items: Item[]) {
  const h = items.map((x) => estimate(x) + 16);
  const start = [48, 0, 48];
  let best: number[] = [];

  if (items.length <= 10) {
    let bestSpread = Infinity;
    const pick: number[] = [];
    const heights = [...start];
    const walk = (i: number) => {
      if (i === items.length) {
        const spread = Math.max(...heights) - Math.min(...heights);
        if (spread < bestSpread) [bestSpread, best] = [spread, [...pick]];
        return;
      }
      for (let c = 0; c < 3; c++) {
        pick[i] = c;
        heights[c] += h[i];
        walk(i + 1);
        heights[c] -= h[i];
      }
    };
    walk(0);
  } else {
    const heights = [...start];
    h.map((v, i) => ({ v, i }))
      .sort((a, b) => b.v - a.v || a.i - b.i)
      .forEach(({ v, i }) => {
        const c = heights.indexOf(Math.min(...heights));
        best[i] = c;
        heights[c] += v;
      });
  }
  return [0, 1, 2].map((c) => items.map((x, i) => ({ x, i })).filter(({ i }) => best[i] === c));
}

/**
 * On a mouse, a quote shows three lines and the rest on hover or keyboard focus (founders, 2026-12-11).
 * The card is always as tall as the full quote, so nothing around it moves. Resting, the name and
 * words are pushed down by the hidden lines and those lines are clipped off; on hover both slide
 * back, so the words rise smoothly over the photo (transform + clip-path only, 250ms).
 * Touch screens have no hover: they show the full quote.
 */
function Reveal({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    const p = el?.querySelector("blockquote p");
    if (!el || !(p instanceof HTMLElement)) return;
    const mouse = matchMedia("(hover: hover) and (pointer: fine)");
    const measure = () => {
      const line = parseFloat(getComputedStyle(p).lineHeight);
      const hide = mouse.matches ? Math.max(0, p.offsetHeight - 3 * line) : 0;
      el.style.setProperty("--hide", `${Math.round(hide)}px`);
      // Animate only once measured: the first placement must not slide.
      requestAnimationFrame(() => (el.dataset.ready = ""));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(p);
    mouse.addEventListener("change", measure);
    return () => {
      ro.disconnect();
      mouse.removeEventListener("change", measure);
    };
  }, []);
  return (
    <div
      ref={ref}
      className={cn(
        "translate-y-(--hide) [clip-path:inset(0_0_var(--hide)_0)]",
        "group-hover/q:translate-y-0 group-hover/q:[clip-path:inset(0)] group-focus-visible/q:translate-y-0 group-focus-visible/q:[clip-path:inset(0)]",
        "data-ready:[transition:translate_250ms_var(--ease-in-out),clip-path_250ms_var(--ease-in-out)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

function QuoteCard({ x, sample }: { x: Quote; sample: boolean }) {
  const href = x.profile ? (x.type === "brand" ? `/brands/${x.profile}` : `/creator/${x.profile}`) : null;
  // Every card is a photo card (founders, 2026-12-11): the large photo, else the avatar.
  const photo = x.cover ?? x.avatar ?? (sample ? sampleAvatar(x.name) : undefined);
  const card = photo ? (
    <PhotoQuote x={x} photo={photo} pressable={!!href} />
  ) : (
    <figure
      className={cn(
        "group/q bg-card p-6 shadow-(--shadow-soft) ring-1 ring-foreground/[0.05] sm:p-7",
        CORNER,
        href && "transition-[scale] duration-160 ease-out active:scale-[0.98]",
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <NamedAvatar name={x.name} className="size-12" />
        <QuoteMark className="opacity-15" />
      </div>
      <Reveal className="mt-4">
        <Words x={x} muted="text-muted-foreground" body="text-foreground/80" />
      </Reveal>
    </figure>
  );
  if (!href) return card;
  return (
    <Link
      href={href}
      className="group/q block rounded-[2rem] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      {card}
    </Link>
  );
}

/**
 * A quote on the person's own photo (founders' reference, 2026-12-10): the photo fills the card,
 * a black fade rises from the bottom, and the name and words sit on it in white. While the full
 * quote shows, the photo dims a little more so the longer text stays readable.
 */
function PhotoQuote({ x, photo, pressable }: { x: Quote; photo: string; pressable: boolean }) {
  return (
    <figure
      className={cn(
        "group/q relative isolate overflow-hidden bg-foreground px-6 pt-56 pb-6 text-white shadow-(--shadow-soft) sm:px-7 sm:pb-7",
        CORNER,
        pressable && "transition-[scale] duration-160 ease-out active:scale-[0.98]",
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a local photo, already sized */}
      <img src={photo} alt="" className="absolute inset-0 -z-10 size-full object-cover object-top" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/90 via-black/60 via-50% to-transparent" />
      <div
        className={cn(
          "absolute inset-0 -z-10 bg-black/45 opacity-0 transition-opacity duration-250 ease-in-out group-focus-visible/q:opacity-100",
          "[@media(hover:hover)_and_(pointer:fine)]:group-hover/q:opacity-100",
        )}
      />
      <QuoteMark className="absolute top-6 right-6 opacity-70 sm:top-7 sm:right-7" />
      <Reveal>
        <Words x={x} muted="text-white/70" body="text-white/90" />
      </Reveal>
    </figure>
  );
}

function Words({ x, muted, body }: { x: Quote; muted: string; body: string }) {
  const t = useTranslations("landing.testimonials");
  return (
    <>
      <div className="min-w-0">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[15px] font-semibold">{x.name}</span>
          {x.type && (
            <Badge variant={x.type === "brand" ? "sun" : "sky"}>
              {x.type === "brand" ? t("typeBrand") : t("typeCreator")}
            </Badge>
          )}
        </span>
        {x.followers != null ? (
          <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[13px]">
            <span className={cn("truncate", muted)}>{x.handle}</span>
            <span aria-hidden className="flex shrink-0 items-center gap-1 font-medium tabular-nums">
              <HugeiconsIcon icon={InstagramIcon} strokeWidth={2} className="size-3.5" />
              {COMPACT.format(x.followers)} {t("followersWord")}
            </span>
            <span className="sr-only">{t("followers", { count: x.followers })}</span>
          </span>
        ) : (
          <span className={cn("mt-0.5 block text-[13px]", muted)}>{x.role}</span>
        )}
      </div>
      <blockquote className="mt-4">
        <QuoteText text={x.quote} className={body} />
      </blockquote>
    </>
  );
}

const MOUSE = "(hover: hover) and (pointer: fine)";
const subscribeMouse = (cb: () => void) => {
  const mq = matchMedia(MOUSE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
/** A mouse can hover; touch screens can't. The server renders the mouse version. */
const useMouse = () =>
  useSyncExternalStore(
    subscribeMouse,
    () => matchMedia(MOUSE).matches,
    () => true,
  );

/**
 * Touch screens have no hover, so they get LinkedIn's way (founders, 2026-12-11): three lines with
 * "daha çox" at the end of the third, which fades out under it. A tap opens the rest (the height
 * eases open, 250ms, like an accordion) and doesn't follow the card's profile link. No way back:
 * scrolling on is enough. A mouse keeps the full text here; Reveal hides and shows it.
 */
function QuoteText({ text, className }: { text: string; className: string }) {
  const t = useTranslations("landing.testimonials");
  const mouse = useMouse();
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [long, setLong] = useState(false);
  const clamped = !mouse && open === null;

  // "daha çox" only when there is more than three lines to show.
  useEffect(() => {
    const p = ref.current;
    if (!p || !clamped) return;
    const check = () => setLong(p.scrollHeight > p.clientHeight + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(p);
    return () => ro.disconnect();
  }, [clamped]);

  return (
    <div className="relative">
      <p
        ref={ref}
        style={mouse ? undefined : { maxHeight: open ?? "3lh" }}
        className={cn(
          "text-[15px] leading-relaxed text-pretty",
          !mouse && "overflow-hidden [transition:max-height_250ms_var(--ease-in-out)]",
          clamped &&
            long &&
            "[mask:linear-gradient(#000,#000)_top/100%_calc(100%-1lh)_no-repeat,linear-gradient(to_left,transparent_5.5rem,#000_8rem)_bottom/100%_1lh_no-repeat]",
          className,
        )}
      >
        {text}
      </p>
      {clamped && long && (
        <button
          type="button"
          onClick={(e) => {
            // Inside a card that links to a profile: open the text, not the page.
            e.preventDefault();
            e.stopPropagation();
            setOpen(ref.current?.scrollHeight ?? null);
          }}
          className="absolute right-0 bottom-0 text-[15px] leading-relaxed font-semibold transition-opacity duration-150 ease-out active:opacity-60"
        >
          {t("more")}
        </button>
      )}
    </div>
  );
}

function QuoteMark({ className }: { className?: string }) {
  return (
    <HugeiconsIcon
      icon={QuoteDownIcon}
      strokeWidth={3}
      // Free Hugeicons are outline only: fill the heads (odd paths) for a bold mark.
      className={cn("size-7 [&_path:nth-child(odd)]:fill-current", className)}
    />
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
