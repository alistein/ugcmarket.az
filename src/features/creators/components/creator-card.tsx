"use client";

import { InstagramIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { thumb } from "@/lib/image";
import { portfolioPath } from "@/lib/portfolio";
import { cn } from "@/lib/utils";
import { isEnabledNetwork } from "@/schemas";
import type { ShowcaseCreator } from "../hooks";

/** Checked followers when the server has them for the same handle, otherwise self-reported. */
function followersOf(c: ShowcaseCreator) {
  const s = c.creator_socials.find((x) => isEnabledNetwork(x.network));
  if (!s) return null;
  const st = c.creator_social_stats?.find(
    (x) =>
      x.network === s.network && x.handle.toLowerCase() === s.handle.toLowerCase() && x.followers != null,
  );
  return { network: s.network, handle: s.handle, followers: st?.followers ?? s.followers };
}

/**
 * iOS-style smooth corners (corner-shape: squircle, founders 2026-12-03). A squircle reads smaller
 * than a circular arc of the same radius, so the radius grows where the browser supports it;
 * elsewhere the corners stay circular.
 */
const OUTER_CORNERS =
  "rounded-[2.75rem] [corner-shape:squircle] supports-[corner-shape:squircle]:rounded-[3.5rem]";

// Founders' card reference (2026-12-03), copied as closely as the kit allows; a few one-off
// values below exist only for this card: the gloss on the black button and the chip highlight.
const CHIP =
  "h-6 px-2.5 font-normal text-foreground/75 shadow-[0_1px_2px_oklch(0_0_0/0.06),inset_0_1px_0_oklch(1_0_0/0.7)]";
// Directions on the muted band: a gray a step darker than the band, so they stand out (founders, 2026-12-04).
const BAND_CHIP = "bg-[color-mix(in_oklch,var(--muted),var(--foreground)_9%)] text-foreground/80";
const GLOSS =
  "shadow-[inset_0_1px_0_oklch(1_0_0/0.14),inset_0_-3px_8px_oklch(1_0_0/0.16),0_6px_14px_-6px_oklch(0_0_0/0.45)]";

/** 223.140: a dot between thousands in every language (founders, 2026-12-04). */
const FOLLOWERS = new Intl.NumberFormat("de-DE");

export function CreatorCardSkeleton() {
  return <Skeleton className={cn("h-[19.5rem]", OUTER_CORNERS)} />;
}

/**
 * A creator as a card (landing showcase and /creators): a plain muted band (the founders dropped
 * the gradients, 2026-12-03), photo over the edge of the white card, name, content direction and followers, bio, then "profilə baxın" and their
 * Instagram.
 */
export function CreatorCard({ creator: c }: { creator: ShowcaseCreator }) {
  const t = useTranslations("creatorCard");
  const tt = useTranslations("taxonomy");
  const f = followersOf(c);
  // One direction by name, the rest as "+N" (founders, 2026-12-04).
  const shown = c.categories.slice(0, 1);
  const rest = c.categories.slice(1);

  return (
    <article
      className={cn(
        "relative flex h-full flex-col bg-muted p-2.5 pt-[5.5rem] shadow-(--shadow-float)",
        OUTER_CORNERS,
      )}
    >
      {/* Content directions in the band's top-right corner, above where the photo rises. */}
      {shown.length > 0 && (
        <div className="absolute inset-x-5 top-5 flex justify-end gap-1.5">
          {shown.map((cat) => (
            <Badge key={cat} variant="secondary" className={cn(CHIP, BAND_CHIP, "min-w-0 shrink")}>
              <span className="truncate">{tt(`categories.${cat}` as never)}</span>
            </Badge>
          ))}
          {rest.length > 0 && (
            <Badge
              variant="secondary"
              className={cn(CHIP, BAND_CHIP, "tabular-nums")}
              title={rest.map((cat) => tt(`categories.${cat}` as never)).join(", ")}
            >
              +{rest.length}
            </Badge>
          )}
        </div>
      )}
      <div className="flex flex-1 flex-col rounded-[2.125rem] bg-card p-2.5 [corner-shape:squircle] supports-[corner-shape:squircle]:rounded-[2.875rem]">
        {/* Photo and the name/chips column share one line, bottoms aligned; 30px of the photo
            rises over the band (-mt-10 cancels p-2.5 plus 30px). */}
        <div className="flex items-end gap-4 px-3.5">
          {/* eslint-disable-next-line @next/next/no-img-element -- user uploads from Supabase storage */}
          <img
            src={thumb(c.avatar_url ?? "", 256)}
            alt=""
            className="-mt-10 size-24 shrink-0 rounded-full object-cover shadow-(--shadow-raised)"
          />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[1.375rem] leading-tight font-medium tracking-[-0.025em]">
              {c.display_name}
            </h3>
            {f && f.followers > 0 && (
              // Plain text, dots between thousands: 223.140 (founders, 2026-12-04).
              <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-primary tabular-nums">
                {/* Solar has no brand logos, so the Instagram mark comes from Hugeicons like the button's. */}
                <HugeiconsIcon icon={InstagramIcon} strokeWidth={1.8} className="size-4 shrink-0" />
                {FOLLOWERS.format(f.followers)} {t("followers")}
              </p>
            )}
          </div>
        </div>

        {c.bio && (
          <p className="mt-4 line-clamp-2 px-3.5 text-sm leading-relaxed text-muted-foreground">{c.bio}</p>
        )}

        <div className="min-h-5 flex-1" />
        <div className="flex items-center gap-2.5">
          <Link
            href={portfolioPath(c.handle)}
            className={cn(
              "flex h-14 flex-1 items-center justify-center rounded-full bg-foreground text-base font-medium text-background outline-none [transition:scale_160ms_var(--ease-out)] focus-visible:ring-4 focus-visible:ring-ring/25 active:scale-[0.97]",
              GLOSS,
            )}
          >
            {t("profile")}
          </Link>
          {f && (
            <a
              href={`https://instagram.com/${encodeURIComponent(f.handle)}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("instagram", { handle: f.handle })}
              className="flex size-14 shrink-0 items-center justify-center rounded-full bg-card shadow-[0_1px_2px_oklch(0_0_0/0.04)] ring-1 ring-foreground/[0.07] outline-none [transition:scale_160ms_var(--ease-out),background-color_150ms_ease] hover:bg-muted focus-visible:ring-4 focus-visible:ring-ring/25 active:scale-[0.97]"
            >
              <HugeiconsIcon icon={InstagramIcon} strokeWidth={1.5} className="size-5" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
