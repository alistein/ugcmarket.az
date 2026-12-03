"use client";

import { InstagramIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatAmount } from "@/features/campaigns/components/listing-card";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { isEnabledNetwork } from "@/schemas";
import type { ShowcaseCreator } from "../hooks";

/**
 * One soft mesh gradient per card, from the founders' reference (2026-12-03): a warm glow over a
 * cool base, each in a different pair of hues. Decoration behind the white card only.
 */
export const GRADIENTS = [
  // sunset: amber glow over blue-pink
  "radial-gradient(45% 70% at 42% 30%, oklch(0.8 0.17 65) 0%, transparent 70%), radial-gradient(50% 80% at 72% 25%, oklch(0.72 0.15 25) 0%, transparent 75%), linear-gradient(120deg, oklch(0.82 0.04 240), oklch(0.78 0.07 350) 60%, oklch(0.8 0.05 290))",
  // lagoon: mint over sky
  "radial-gradient(45% 70% at 35% 30%, oklch(0.85 0.13 165) 0%, transparent 70%), radial-gradient(50% 80% at 75% 25%, oklch(0.72 0.12 220) 0%, transparent 75%), linear-gradient(120deg, oklch(0.88 0.05 120), oklch(0.78 0.07 230) 60%, oklch(0.82 0.05 280))",
  // orchid: pink over violet
  "radial-gradient(45% 70% at 40% 30%, oklch(0.78 0.15 350) 0%, transparent 70%), radial-gradient(50% 80% at 72% 25%, oklch(0.66 0.16 300) 0%, transparent 75%), linear-gradient(120deg, oklch(0.85 0.05 20), oklch(0.75 0.08 310) 60%, oklch(0.8 0.05 260))",
  // citrus: sun over coral
  "radial-gradient(45% 70% at 38% 30%, oklch(0.9 0.15 100) 0%, transparent 70%), radial-gradient(50% 80% at 74% 25%, oklch(0.74 0.16 40) 0%, transparent 75%), linear-gradient(120deg, oklch(0.88 0.06 80), oklch(0.8 0.09 30) 60%, oklch(0.82 0.05 350))",
  // dusk: indigo over rose
  "radial-gradient(45% 70% at 40% 30%, oklch(0.68 0.14 270) 0%, transparent 70%), radial-gradient(50% 80% at 74% 25%, oklch(0.76 0.12 10) 0%, transparent 75%), linear-gradient(120deg, oklch(0.8 0.05 230), oklch(0.74 0.08 290) 60%, oklch(0.82 0.06 20))",
  // meadow: lime over teal
  "radial-gradient(45% 70% at 38% 30%, oklch(0.88 0.16 130) 0%, transparent 70%), radial-gradient(50% 80% at 74% 25%, oklch(0.7 0.11 190) 0%, transparent 75%), linear-gradient(120deg, oklch(0.9 0.05 100), oklch(0.78 0.07 180) 60%, oklch(0.8 0.05 240))",
];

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
const GLOSS =
  "shadow-[inset_0_1px_0_oklch(1_0_0/0.14),inset_0_-3px_8px_oklch(1_0_0/0.16),0_6px_14px_-6px_oklch(0_0_0/0.45)]";

export function CreatorCardSkeleton() {
  return <Skeleton className={cn("h-[19.5rem]", OUTER_CORNERS)} />;
}

/**
 * A creator as a card (landing showcase and /creators): gradient band, photo over the edge of
 * the white card, name, content direction and followers, bio, then "profilə baxın" and their
 * Instagram. `index` picks the gradient, so neighbours differ.
 */
export function CreatorCard({ creator: c, index }: { creator: ShowcaseCreator; index: number }) {
  const t = useTranslations("creatorCard");
  const gradient = GRADIENTS[index % GRADIENTS.length];
  const tt = useTranslations("taxonomy");
  const locale = useLocale();
  const f = followersOf(c);
  const category = c.categories[0];

  return (
    <article
      className={cn("flex h-full flex-col p-2.5 pt-[5.5rem] shadow-(--shadow-float)", OUTER_CORNERS)}
      style={{ background: gradient }}
    >
      <div className="flex flex-1 flex-col rounded-[2.125rem] bg-card p-2.5 [corner-shape:squircle] supports-[corner-shape:squircle]:rounded-[2.875rem]">
        {/* Photo and the name/chips column share one line, bottoms aligned; 30px of the photo
            rises over the gradient (-mt-10 cancels p-2.5 plus 30px). */}
        <div className="flex items-end gap-4 px-3.5">
          {/* eslint-disable-next-line @next/next/no-img-element -- user uploads from Supabase storage */}
          <img
            src={c.avatar_url ?? ""}
            alt=""
            className="-mt-10 size-24 shrink-0 rounded-full object-cover shadow-(--shadow-raised)"
          />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[1.375rem] leading-tight font-medium tracking-[-0.025em]">
              {c.display_name}
            </h3>
            {/* One line, like the reference: a long direction truncates so the chips stay level
                with the bottom of the photo. */}
            <div className="mt-1.5 flex gap-1.5">
              {category && (
                <Badge variant="sky" className={cn(CHIP, "min-w-0 shrink")}>
                  <span className="truncate">{tt(`categories.${category}` as never)}</span>
                </Badge>
              )}
              {f && f.followers > 0 && (
                <Badge variant="sun" className={cn(CHIP, "tabular-nums")}>
                  {formatAmount(f.followers, locale)} {t("followers")}
                </Badge>
              )}
            </div>
          </div>
        </div>

        {c.bio && (
          <p className="mt-4 line-clamp-2 px-3.5 text-sm leading-relaxed text-muted-foreground">{c.bio}</p>
        )}

        <div className="min-h-5 flex-1" />
        <div className="flex items-center gap-2.5">
          <Link
            href={`/creator/${c.handle}`}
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
