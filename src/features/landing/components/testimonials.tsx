"use client";

import { ArrowRight01Icon, InstagramIcon, QuoteDownIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import * as React from "react";
import { useTranslations } from "next-intl";
import { NamedAvatar } from "@/components/shared/named-avatar";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type Testimonial = { quote: string; name: string; handle: string; followers: number };

/** "18.3K": the grey corner is narrow on phones, so the count is short; the full one is read out. */
const COMPACT = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/*
 * Only real quotes, with the person's permission, go in messages (landing.testimonials.items).
 * A made-up review on a live marketplace would mislead visitors. First one: Ayan Zada (2026-12-09).
 */

/** One per swipe on phones, two on tablets, three across on desktop. */
const CARD = "flex w-[85%] shrink-0 snap-start flex-col sm:w-[calc(50%-0.5rem)]";
const THIRD = "lg:w-[calc((100%-2rem)/3)]";
/** One real quote beside two invitations: the quote gets more room, so the handle fits. */
const WIDE = "max-sm:w-[92%] lg:w-[calc((100%-2rem)*0.42)]";
const NARROW = "lg:w-[calc((100%-2rem)*0.285)]";

/** Squircle outer corners, like the listing and creator cards. */
const CORNER_T =
  "[corner-shape:squircle] rounded-t-[2.5rem] supports-[corner-shape:squircle]:rounded-t-[3.25rem]";
const CORNER_ALL =
  "[corner-shape:squircle] rounded-[2.5rem] supports-[corner-shape:squircle]:rounded-[3.25rem]";
const CORNER_BR =
  "[corner-shape:squircle] rounded-br-[2.5rem] supports-[corner-shape:squircle]:rounded-br-[3.25rem]";

/**
 * Landing: what brands and creators say, after "who it's for" (founders' reference, 2026-12-09).
 * Grey cards with the author on a tab cut into the bottom-left corner. One card per swipe on
 * phones, three across on desktop; dots show the position when not all fit.
 */
export function Testimonials() {
  const t = useTranslations("landing.testimonials");
  const items = t.raw("items") as Testimonial[];
  const tl = useTranslations("landing.hero");
  // Until there are three real quotes, the row is filled with invitations, never made-up
  // reviews (founders, 2026-12-09): brands first, then creators.
  const invites = (["brand", "creator"] as const).slice(0, Math.max(0, 3 - items.length));
  const count = items.length + invites.length;
  const scroller = React.useRef<HTMLUListElement>(null);
  const [active, setActive] = React.useState(0);
  const [pages, setPages] = React.useState(1);

  React.useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const card = el.firstElementChild as HTMLElement | null;
        if (!card) return;
        const step = card.offsetWidth + parseFloat(getComputedStyle(el).columnGap || "0");
        const perView = Math.max(1, Math.round((el.clientWidth + 1) / step));
        // Cards can differ in width, so "all fit" comes from the real overflow.
        setPages(el.scrollWidth <= el.clientWidth + 1 ? 1 : Math.max(2, count - perView + 1));
        setActive(Math.round(el.scrollLeft / step));
      });
    };
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", measure);
      ro.disconnect();
    };
  }, [count]);

  const goTo = (i: number) => {
    const el = scroller.current;
    const card = el?.children[i] as HTMLElement | undefined;
    if (el && card)
      el.scrollTo({
        left: card.offsetLeft - el.offsetLeft - parseFloat(getComputedStyle(el).paddingLeft),
        behavior: "smooth",
      });
  };

  if (items.length === 0) return null;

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
        ref={scroller}
        aria-label={t("title")}
        tabIndex={0}
        className={cn(
          "-mx-4 flex snap-x snap-mandatory scroll-px-4 [scrollbar-width:none] gap-4 overflow-x-auto overscroll-x-contain px-4 outline-none focus-visible:ring-4 focus-visible:ring-ring/25 [&::-webkit-scrollbar]:hidden",
          // One or two quotes sit in the middle instead of leaving the row half empty.
          count < 3 && "lg:justify-center",
        )}
      >
        {items.map((x) => (
          <li key={x.handle} className={cn(CARD, items.length === 1 && invites.length ? WIDE : THIRD)}>
            {/* The grey is drawn in two pieces around the author tab, so the tab is a real cut
                that shows the page through it. Rounding the grey's inner corners makes the
                joins curve the way an iOS cut-out does. */}
            <figure className="contents">
              <blockquote
                className={cn(
                  "flex min-h-56 flex-1 flex-col rounded-bl-[1.25rem] bg-muted px-6 pt-6 pb-8",
                  CORNER_T,
                )}
              >
                <HugeiconsIcon
                  icon={QuoteDownIcon}
                  strokeWidth={3}
                  // Free Hugeicons are outline only: fill the heads (odd paths) for a bold mark.
                  className="size-9 text-primary opacity-30 [&_path:nth-child(odd)]:fill-current"
                />
                <p className="mt-5 text-lg leading-snug tracking-[-0.015em] text-pretty">{x.quote}</p>
              </blockquote>
              <div className="flex">
                <figcaption className="relative flex min-w-0 items-center gap-3 py-3 pr-5 pl-1 sm:pr-6">
                  {/* The concave corner: grey everywhere in this square except a quarter circle. */}
                  <span
                    aria-hidden
                    className="absolute top-0 right-0 size-5 bg-[radial-gradient(circle_at_0_100%,transparent_calc(1.25rem-0.5px),var(--muted)_1.25rem)]"
                  />
                  <NamedAvatar name={x.name} className="size-10" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{x.name}</span>
                    <span className="block truncate text-[13px] text-muted-foreground">{x.handle}</span>
                  </span>
                </figcaption>
                <div
                  className={cn(
                    "relative flex flex-1 items-center justify-end gap-1.5 rounded-bl-[1.25rem] bg-muted pr-5 pl-2 text-sm sm:pr-6 sm:pl-3 font-medium tabular-nums",
                    CORNER_BR,
                  )}
                >
                  <HugeiconsIcon
                    icon={InstagramIcon}
                    strokeWidth={1.8}
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                  <span aria-hidden className="flex min-w-0 items-baseline gap-1">
                    {COMPACT.format(x.followers)}
                    {/* The word needs room the grey corner only has from two columns up. */}
                    <span className="hidden truncate font-normal text-muted-foreground sm:inline">
                      {t("followersWord")}
                    </span>
                  </span>
                  <span className="sr-only">{t("followers", { count: x.followers })}</span>
                </div>
              </div>
            </figure>
          </li>
        ))}
        {invites.map((role) => (
          <li key={role} className={cn(CARD, items.length === 1 ? NARROW : THIRD)}>
            <div className={cn("flex flex-1 flex-col bg-muted/60 p-6", CORNER_ALL)}>
              <HugeiconsIcon
                icon={QuoteDownIcon}
                strokeWidth={3}
                className="size-9 text-foreground opacity-10 [&_path:nth-child(odd)]:fill-current"
              />
              <p className="mt-5 text-lg leading-snug tracking-[-0.015em] text-pretty text-muted-foreground">
                {t(role === "brand" ? "placeholderBrand" : "placeholderCreator")}
              </p>
              <Link
                href={{ pathname: "/signup", query: { role } }}
                className="mt-auto inline-flex items-center gap-1 self-start rounded-full pt-6 text-sm font-medium outline-none hover:underline focus-visible:ring-4 focus-visible:ring-ring/25"
              >
                {tl(role === "brand" ? "ctaBrand" : "ctaCreator")}
                <HugeiconsIcon icon={ArrowRight01Icon} strokeWidth={2} className="size-4" />
              </Link>
            </div>
          </li>
        ))}
      </ul>

      {pages > 1 && (
        <div className="mt-6 flex justify-center gap-1.5" aria-hidden>
          {Array.from({ length: pages }, (_, i) => (
            <button
              key={i}
              type="button"
              tabIndex={-1}
              onClick={() => goTo(i)}
              className={cn(
                "h-1 w-4 rounded-full [transition:background-color_150ms_ease]",
                i === Math.min(active, pages - 1) ? "bg-foreground" : "bg-foreground/15",
              )}
            />
          ))}
        </div>
      )}
    </section>
  );
}
