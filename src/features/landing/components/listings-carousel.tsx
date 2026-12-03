"use client";

import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import * as React from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LANDING_CORNERS, ListingCard } from "@/features/campaigns/components/listing-card";
import { useLandingListings, viewerKey } from "@/features/campaigns/hooks";
import { useMe } from "@/features/me/hooks";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { useHasSessionCookie } from "../session";

/** Fewer open listings than this and the section keeps the phone mockup: a thin carousel looks empty. */
const MIN = 3;

/**
 * Where a card sits by its distance from the centre: scale, and a sideways shift that puts it
 * edge to edge with its neighbour (half widths, in % of its own unscaled width) tucked under by
 * OVERLAP px (founders, 2026-12-03: -14px, no gap). Cards further than 2 away fade out.
 */
const SCALE = [1, 0.9, 0.8];
const X = [0, 95, 180];
const OVERLAP = 14;

/** Shortest signed distance from the active card on a loop of `n`. */
function offset(i: number, active: number, n: number) {
  let d = (((i - active) % n) + n) % n;
  if (d > n / 2) d -= n;
  return d;
}

function slot(d: number) {
  const a = Math.min(Math.abs(d), 2);
  return {
    transform: `translateX(calc(${Math.sign(d)} * (${X[a]}% - ${a * OVERLAP}px))) scale(${SCALE[a]})`,
    zIndex: 10 - Math.abs(d),
    opacity: Math.abs(d) > 2 ? 0 : 1,
  } as React.CSSProperties;
}

// All cards share one grid cell, so the row is as tall as the tallest card and every card
// stretches to it: content never runs past the bottom padding, whatever the listing says.
const CARD = "[grid-area:1/1] justify-self-center w-[18.5rem] sm:w-[21rem]";
// Moving on screen: ease-in-out, transform/opacity only, interruptible (Emil).
const MOVE = "[transition:transform_300ms_var(--ease-in-out),opacity_300ms_var(--ease-in-out)]";

/**
 * Landing: the newest open listings as a coverflow under "bütün elanlar bir yerdə" (founders,
 * 2026-12-03). One listing in the centre, the next ones stepping back on both sides; arrows,
 * swipe or a click on a side card bring it to the centre, a click on the centre card opens it.
 * Signed-out visitors make one request (no `/api/me`); pay follows the board's rules.
 */
export function ListingsCarousel({ fallback }: { fallback: React.ReactNode }) {
  const t = useTranslations("landing.board");
  const signedIn = useHasSessionCookie();
  const me = useMe(signedIn);
  const viewer = signedIn ? viewerKey(me.data) : "out";
  const listings = useLandingListings(viewer, !signedIn || !me.isPending);
  const items = listings.data ?? [];

  const [active, setActive] = React.useState(0);
  const n = items.length;
  const step = (by: number) => setActive((a) => (((a + by) % n) + n) % n);

  // Swipe: a horizontal drag of 40px steps once; the click that ends a drag opens nothing.
  const drag = React.useRef<{ x: number; moved: boolean } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => (drag.current = { x: e.clientX, moved: false });
  const onPointerUp = (e: React.PointerEvent) => {
    const start = drag.current;
    if (!start) return;
    const dx = e.clientX - start.x;
    if (Math.abs(dx) > 40) {
      start.moved = true;
      step(dx < 0 ? 1 : -1);
    }
  };

  const loading = (signedIn && me.isPending) || listings.isPending;
  if (!loading && (listings.isError || n < MIN)) return <>{fallback}</>;

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={t("carousel")}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") step(-1);
        if (e.key === "ArrowRight") step(1);
      }}
    >
      {/* Wider than the text column on large screens, so the outer cards peek in at the faded edges.
          py-8 is room for the card shadows (overflow is hidden). */}
      <div
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        className="relative -my-8 grid touch-pan-y overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_14%,black_86%,transparent)] py-8 select-none xl:-mx-16 2xl:-mx-40"
      >
        {loading
          ? [-2, -1, 0, 1, 2].map((d) => (
              <div key={d} className={CARD} style={slot(d)}>
                <Skeleton className={cn("h-[17rem]", LANDING_CORNERS)} />
              </div>
            ))
          : items.map((c, i) => {
              const d = offset(i, active, n);
              const centre = d === 0;
              return (
                <Link
                  key={c.id}
                  href={`/campaigns/${c.slug ?? c.id}`}
                  draggable={false}
                  tabIndex={centre ? 0 : -1}
                  aria-hidden={!centre || undefined}
                  onClick={(e) => {
                    if (drag.current?.moved) e.preventDefault();
                    else if (!centre) {
                      e.preventDefault();
                      setActive(i);
                    }
                  }}
                  className={cn(
                    CARD,
                    MOVE,
                    "group/card outline-none focus-visible:ring-4 focus-visible:ring-ring/25",
                    LANDING_CORNERS,
                    Math.abs(d) > 2 && "pointer-events-none",
                  )}
                  style={slot(d)}
                >
                  <ListingCard
                    compact
                    data={{ ...c, brand: c.brand ?? { name: "", logo_url: null } }}
                    className={cn(
                      "h-full [transition:box-shadow_200ms_ease]",
                      centre
                        ? "shadow-(--shadow-raised)"
                        : "shadow-(--shadow-soft) [@media(hover:hover)_and_(pointer:fine)]:group-hover/card:shadow-(--shadow-raised)",
                    )}
                  />
                </Link>
              );
            })}
      </div>

      <div className="mt-8 flex items-center justify-center gap-6">
        <Button
          variant="outline"
          size="icon-lg"
          className="rounded-full"
          aria-label={t("prev")}
          disabled={loading}
          onClick={() => step(-1)}
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} />
        </Button>
        {/* Same outline pill as "bütün kreatorlar" under the creator cards (founders, 2026-12-03). */}
        <Button
          variant="outline"
          size="lg"
          className="rounded-full px-6"
          nativeButton={false}
          render={<Link href="/campaigns" />}
        >
          {t("all")}
        </Button>
        <Button
          variant="outline"
          size="icon-lg"
          className="rounded-full"
          aria-label={t("next")}
          disabled={loading}
          onClick={() => step(1)}
        >
          <HugeiconsIcon icon={ArrowRight01Icon} strokeWidth={2} />
        </Button>
      </div>
    </div>
  );
}
