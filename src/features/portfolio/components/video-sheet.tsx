"use client";

import {
  Cancel01Icon,
  Comment01Icon,
  FavouriteIcon,
  InstagramIcon,
  PencilEdit02Icon,
  PlayIcon,
  ViewIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { NamedAvatar } from "@/components/shared/named-avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetFooter, SheetTitle } from "@/components/ui/sheet";
import { useMediaQuery } from "@/lib/use-media-query";
import { thumb } from "@/lib/image";
import { cn } from "@/lib/utils";
import type { Portfolio, PortfolioBrand, PortfolioVideo } from "@/schemas";
import { useCount } from "../hooks";
import { VideoEditor } from "./video-editor";
import { ViaBadge } from "./video-tile";

/**
 * One video: from the bottom on phones, from the side on computers. The video itself, its name, for which
 * brand it was made, the numbers and a way to Instagram. The owner edits it here too.
 */
export function VideoSheet({
  videoId,
  videos,
  brands,
  editing: portfolio,
  onClose,
}: {
  videoId: string | null;
  videos: PortfolioVideo[];
  brands: PortfolioBrand[];
  /** The owner's portfolio: shows the edit button. */
  editing?: Portfolio;
  onClose: () => void;
}) {
  const desktop = useMediaQuery("(min-width: 640px)");
  const video = videos.find((v) => v.id === videoId) ?? null;
  // Keeps the last video on screen while the sheet slides away.
  const [shown, setShown] = useState(video);
  if (video && video !== shown) setShown(video);
  return (
    <Sheet open={!!video} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side={desktop ? "right" : "bottom"}
        showCloseButton={false}
        className="data-[side=bottom]:max-h-[calc(100dvh-0.5rem)] sm:max-w-md!"
      >
        {shown && (
          <Details key={shown.id} video={shown} brands={brands} portfolio={portfolio} onClose={onClose} />
        )}
      </SheetContent>
    </Sheet>
  );
}

/** ISO → "21.11.2026" (locale month names are unreliable for az). */
const date = (iso: string) => iso.slice(0, 10).split("-").reverse().join(".");

function Details({
  video: v,
  brands,
  portfolio,
  onClose,
}: {
  video: PortfolioVideo;
  brands: PortfolioBrand[];
  portfolio?: Portfolio;
  onClose: () => void;
}) {
  const t = useTranslations("portfolio.sheet");
  const to = useTranslations("portfolio.owner");
  const count = useCount();
  const [editing, setEditing] = useState(false);
  const madeFor = brands.filter((b) => v.brand_ids.includes(b.id));
  const stats = [
    { icon: ViewIcon, value: v.views, label: t("views") },
    { icon: FavouriteIcon, value: v.likes, label: t("likes") },
    { icon: Comment01Icon, value: v.comments, label: t("comments") },
  ].filter((s) => s.value != null);

  if (editing && portfolio)
    return (
      <VideoEditor video={v} portfolio={portfolio} onDone={() => setEditing(false)} onRemoved={onClose} />
    );

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-3">
        <Media video={v} />
        <div className="grid grid-cols-1 gap-4 px-3 pt-4">
          <div>
            <SheetTitle className="text-lg leading-snug font-semibold tracking-[-0.02em] text-pretty break-words">
              {v.title ?? t("untitled")}
            </SheetTitle>
            {v.posted_at && <p className="mt-1 text-muted-foreground tabular-nums">{date(v.posted_at)}</p>}
          </div>
          {(madeFor.length > 0 || v.via_ugcmarket) && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {madeFor.map((b) => (
                <span key={b.id} className="inline-flex max-w-full min-w-0 items-center gap-2 font-medium">
                  <NamedAvatar
                    name={b.name}
                    src={b.avatar_url}
                    square
                    className="size-7"
                    fallbackClassName="text-xs"
                  />
                  <span className="min-w-0 truncate">{t("madeFor", { brand: b.name })}</span>
                </span>
              ))}
              {v.via_ugcmarket && <ViaBadge className="ring-1 ring-foreground/[0.07]" />}
            </div>
          )}
          {stats.length ? (
            <dl className="flex gap-8">
              {stats.map((s) => (
                <div key={s.label} className="flex flex-col-reverse">
                  <dt className="flex items-center gap-1 text-[13px] text-muted-foreground">
                    <HugeiconsIcon icon={s.icon} strokeWidth={2} className="size-3.5" />
                    {s.label}
                  </dt>
                  <dd className="text-2xl font-semibold tracking-[-0.03em] tabular-nums">{count(s.value)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-pretty text-muted-foreground">
              {t(v.foreign ? (portfolio ? "foreignOwner" : "foreign") : "waiting")}
            </p>
          )}
        </div>
      </div>
      <SheetFooter className="flex-row px-6 pt-5 pb-6">
        <Button
          className="flex-1 text-[15px] font-semibold max-sm:h-12"
          nativeButton={false}
          render={<a href={v.url} target="_blank" rel="noopener noreferrer nofollow" />}
        >
          <HugeiconsIcon icon={InstagramIcon} strokeWidth={2} data-icon="inline-start" className="size-5" />
          {t("openInstagram")}
        </Button>
        {portfolio && (
          <Button
            variant="secondary"
            className="text-[15px] font-semibold max-sm:h-12"
            onClick={() => setEditing(true)}
          >
            <HugeiconsIcon icon={PencilEdit02Icon} strokeWidth={2} data-icon="inline-start" />
            {to("edit")}
          </Button>
        )}
      </SheetFooter>
    </>
  );
}

/** An Instagram photo or carousel: a /p/ link that was read and has neither views nor a length. */
const isPhoto = (v: PortfolioVideo) =>
  /\/p\//.test(v.url) && v.likes != null && v.views == null && v.duration_seconds == null;

/**
 * The whole 9:16 frame on a blurred copy of itself. Instagram's own player replaces it on tap: nothing is
 * loaded from Instagram before that, so the sheet opens at once and nobody is tracked for looking.
 * Photos have nothing to play: 4:5, Instagram's tallest feed format, and the button opens the post.
 */
function Media({ video: v }: { video: PortfolioVideo }) {
  const t = useTranslations("portfolio.sheet");
  const [playing, setPlaying] = useState(false);
  const photo = isPhoto(v);
  const code = photo
    ? undefined
    : v.url.match(/instagram\.com\/(?:[\w.]+\/)?(?:reel|reels|p|tv)\/([\w-]+)/)?.[1];
  const frame = cn("relative mx-auto h-full overflow-hidden", photo ? "aspect-[4/5]" : "aspect-[9/16]");
  return (
    <div
      className={cn(
        "relative h-[min(27rem,46dvh)] overflow-hidden rounded-[22px] bg-foreground/85 sm:h-[min(33rem,56dvh)]",
        playing && "h-[min(33rem,64dvh)]",
      )}
    >
      {v.cover_url && (
        // eslint-disable-next-line @next/next/no-img-element -- our own storage URL
        <img
          src={thumb(v.cover_url, 64)}
          alt=""
          className="absolute inset-0 size-full scale-125 object-cover opacity-70 blur-2xl"
        />
      )}
      {playing && code ? (
        <iframe
          src={`https://www.instagram.com/reel/${code}/embed`}
          title={t("player")}
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          className={cn(frame, "block border-0 bg-card")}
        />
      ) : (
        <button
          type="button"
          disabled={!code}
          onClick={() => setPlaying(true)}
          aria-label={code ? t("play") : undefined}
          className={cn(
            frame,
            "group flex items-center justify-center outline-none focus-visible:ring-4 focus-visible:ring-ring/50",
          )}
        >
          {v.cover_url && (
            // eslint-disable-next-line @next/next/no-img-element -- our own storage URL
            <img src={thumb(v.cover_url, 640)} alt="" className="absolute inset-0 size-full object-cover" />
          )}
          {code && (
            <span className="relative flex size-14 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm [transition:scale_160ms_var(--ease-out)] group-active:scale-[0.95]">
              <HugeiconsIcon icon={PlayIcon} strokeWidth={2} className="size-6 translate-x-0.5" />
            </span>
          )}
        </button>
      )}
      <SheetClose
        aria-label={t("close")}
        className="absolute top-2.5 right-2.5 flex size-10 press items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm outline-none focus-visible:ring-4 focus-visible:ring-white/50"
      >
        <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2.25} className="size-5" />
      </SheetClose>
    </div>
  );
}
