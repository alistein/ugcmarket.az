"use client";

import { FavouriteIcon, InstagramIcon, Loading03Icon, ViewIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { Logo } from "@/components/shared/logo";
import { thumb } from "@/lib/image";
import { cn } from "@/lib/utils";
import type { PortfolioVideo } from "@/schemas";
import { useCount } from "../hooks";

/** Phones: edge to edge, two in a row with hairline gaps, like a profile grid on Instagram. */
export function VideoGrid({
  wide,
  narrow,
  children,
}: {
  wide?: boolean;
  /** In a window: three in a row at most, so the views and likes fit on a tile. */
  narrow?: boolean;
  children: React.ReactNode;
}) {
  return (
    <ul
      className={cn(
        "-mx-5 grid grid-cols-2 gap-0.5 sm:mx-0 sm:gap-4",
        narrow ? "lg:grid-cols-3" : "sm:grid-cols-3",
        !narrow && (wide ? "lg:grid-cols-4 xl:grid-cols-5" : "xl:grid-cols-4"),
      )}
    >
      {children}
    </ul>
  );
}

/**
 * One video in the feed: the picture with its views and likes. The name and everything else are in the
 * sheet a tap opens (founders, 2026-12-27).
 */
export function VideoTile({ video: v, onOpen }: { video: PortfolioVideo; onOpen: (id: string) => void }) {
  const t = useTranslations("portfolio");
  const count = useCount();
  const title = v.title ?? t("sheet.untitled");
  const known = v.views != null || v.likes != null;
  return (
    <button
      type="button"
      onClick={() => onOpen(v.id)}
      aria-haspopup="dialog"
      aria-label={known ? t("videos.open", { title, views: count(v.views), likes: count(v.likes) }) : title}
      className="group relative block aspect-[3/4] w-full overflow-hidden bg-muted outline-none [transition:scale_160ms_var(--ease-out)] focus-visible:z-10 focus-visible:ring-4 focus-visible:ring-ring/40 active:scale-[0.98] sm:rounded-2xl"
    >
      {v.cover_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- our own storage URL
        <img
          src={thumb(v.cover_url, 640)}
          alt=""
          loading="lazy"
          decoding="async"
          className="size-full object-cover [transition:scale_250ms_var(--ease-out)] [@media(hover:hover)_and_(pointer:fine)]:group-hover:scale-[1.03]"
        />
      ) : (
        <span className="flex size-full flex-col items-center justify-center gap-2 px-4 text-center text-sm text-muted-foreground">
          <HugeiconsIcon icon={InstagramIcon} strokeWidth={1.75} className="size-7" />
          <span className="line-clamp-3">{title}</span>
        </span>
      )}
      {v.via_ugcmarket && <ViaBadge className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5" />}
      {known && (
        <span
          aria-hidden
          className={cn(
            "absolute inset-x-0 bottom-0 flex items-center gap-3 px-2.5 pb-2.5 text-[17px] leading-none font-semibold text-white tabular-nums",
            // Phones: numbers straight on the picture over a scrim. Wider: one dark pill (Figma).
            "bg-linear-to-t from-black/75 to-transparent pt-14",
            // The narrowest phones: "12,5M" and "312K" still fit side by side.
            "max-[359px]:gap-2 max-[359px]:px-2 max-[359px]:text-[15px]",
            "sm:inset-x-auto sm:bottom-2.5 sm:left-2.5 sm:rounded-full sm:bg-black/45 sm:bg-none sm:py-2 sm:pr-3 sm:pl-2.5 sm:text-sm sm:leading-none sm:backdrop-blur-md",
          )}
        >
          {v.views != null && <Stat icon={ViewIcon} value={count(v.views)} />}
          {v.likes != null && <Stat icon={FavouriteIcon} value={count(v.likes)} />}
        </span>
      )}
    </button>
  );
}

const Stat = ({ icon, value }: { icon: typeof ViewIcon; value: string }) => (
  <span className="inline-flex items-center gap-1">
    <HugeiconsIcon icon={icon} strokeWidth={2.25} className="size-5 sm:size-4" />
    {value}
  </span>
);

/**
 * "This job came through us": our viewfinder mark next to our name, so it reads as a stamp from the
 * platform and not as one more hashtag.
 */
export function ViaBadge({ className }: { className?: string }) {
  const t = useTranslations("portfolio");
  return (
    <span
      title={t("viaTitle")}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full bg-white pr-2.5 pl-2 text-xs font-semibold tracking-[-0.01em] text-[oklch(0.2_0.012_50)] shadow-(--shadow-raised)",
        className,
      )}
    >
      <span aria-hidden className="flex">
        <Logo markOnly className="text-[0.5625rem] text-primary" />
      </span>
      {t("via")}
    </span>
  );
}

/** A link being checked right now (up to a minute). */
export function PendingTile({ className }: { className?: string }) {
  const t = useTranslations("portfolio");
  return (
    <div
      role="status"
      className={cn(
        "flex aspect-[3/4] flex-col items-center justify-center gap-2 bg-muted text-sm text-muted-foreground sm:rounded-2xl",
        className,
      )}
    >
      <HugeiconsIcon icon={Loading03Icon} strokeWidth={2} className="size-5 animate-spin" />
      {t("videos.checking")}
    </div>
  );
}
