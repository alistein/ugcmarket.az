"use client";

import {
  Alert02Icon,
  Clock01Icon,
  PencilEdit02Icon,
  VideoReplayIcon,
  ViewIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { HeaderAction } from "@/components/shared/app-shell";
import { Button } from "@/components/ui/button";
import { AddPortfolioSheet } from "@/features/creators/components/portfolio-editor";
import { useMyCreator, usePendingPortfolioUrls } from "@/features/creators/hooks";
import { Link } from "@/i18n/navigation";
import { portfolioPath, sortVideos } from "@/lib/portfolio";
import { publicPortfolio, showsBrands } from "@/lib/portfolio-folders";
import { cn } from "@/lib/utils";
import type { Portfolio, PortfolioBrand, PortfolioFolder } from "@/schemas";
import { useShallowParams, useVideoParam } from "../hooks";
import { BrandSheet } from "./brand-sheet";
import { PortfolioCover } from "./cover";
import { DeleteFolder, FolderSheet } from "./folder-sheet";
import { PAGE, PortfolioNav } from "./nav";
import { ProfileColumn } from "./profile-column";
import { ProfileProgress } from "./profile-progress";
import { BrandsSection, type FolderAction, FoldersSection, SectionHead, TEXT_ACTION } from "./sections";
import { VideoSheet } from "./video-sheet";
import { PendingTile, VideoGrid, VideoTile } from "./video-tile";

/** Best works on the first screen; the rest are one tap away. */
const FIRST = 8;

/**
 * /@handle: the page a creator sends to brands instead of a media kit (spec docs/specs/creator-portfolio.md).
 * One page for both sides, and the creator's home: /me leads here. The owner gets the same layout with their
 * tools in it and what their profile still misses; "Brend kimi bax" (`?view=public`) shows exactly what a
 * brand sees.
 */
export function PortfolioPage({ portfolio, isOwner }: { portfolio: Portfolio; isOwner: boolean }) {
  const t = useTranslations("portfolio");
  const [params, setParams] = useShallowParams();
  const video = useVideoParam();
  const [sheet, setSheet] = useState<"video" | "folder" | "brand" | "editBrand" | FolderAction | null>(null);
  // The folder its "⋯" was opened for. Kept while its window closes, also when it was just deleted.
  const [managed, setManaged] = useState<PortfolioFolder | null>(null);
  // The brand being edited, kept the same way.
  const [edited, setEdited] = useState<PortfolioBrand | null>(null);
  const grid = useRef<HTMLElement>(null);
  const pending = usePendingPortfolioUrls();

  const asBrand = params.get("view") === "public";
  const owner = isOwner && !asBrand;
  const { data: profile } = useMyCreator(isOwner);
  const query = asBrand ? "?view=public" : "";
  const p = isOwner && !owner ? publicPortfolio(portfolio) : portfolio;
  const c = p.creator;
  // Folders and brands can be edited once the database has them.
  const canEdit = owner && p.editable;

  // The feed: a brand's videos (?brand=), everything (?videos=all), or the best works.
  const brand = p.brands.find((b) => b.id === params.get("brand"));
  const best = p.folders.find((f) => f.kind === "best" && f.video_count > 0);
  const showBest = !brand && !!best && params.get("videos") !== "all";
  const list = sortVideos(
    brand
      ? p.videos.filter((v) => v.brand_ids.includes(brand.id))
      : showBest
        ? p.videos.filter((v) => best!.item_ids.includes(v.id))
        : p.videos,
  );
  const shown = showBest ? list.slice(0, FIRST) : list;
  const title = brand
    ? t("brands.videosWith", { brand: brand.name })
    : showBest
      ? best!.name
      : t(best ? "videos.all" : "videos.title");

  const selectBrand = (id: string | null) => {
    setParams({ brand: id });
    if (!id) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() =>
      grid.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }),
    );
  };

  // The creator's three best videos, like a folder's own. None yet: their photo.
  const covers = sortVideos(p.videos).flatMap((v) => v.cover_url ?? []);
  const close = () => setSheet(null);
  const editBrand = (b: PortfolioBrand) => {
    setEdited(b);
    setSheet("editBrand");
  };

  return (
    <div className="relative min-h-dvh bg-background">
      <PortfolioCover images={covers.length ? covers : [c.avatar_url]} />
      <PortfolioNav handle={c.handle} title={c.display_name}>
        {owner && <HeaderAction role="creator" hasCreator hasBrand={false} />}
        {isOwner && (
          <ViewSwitch asBrand={asBrand} onSwitch={() => setParams({ view: asBrand ? null : "public" })} />
        )}
      </PortfolioNav>
      {isOwner && (
        <div className={cn(PAGE, "relative lg:hidden")}>
          <OwnerNote portfolio={p} asBrand={asBrand} className="pt-3 text-center text-balance" />
        </div>
      )}
      <main
        className={cn(
          PAGE,
          // Quiet texts are see-through ink here: they stay readable on whatever colors the videos give the top.
          "[--muted-foreground:color-mix(in_oklab,var(--foreground)_75%,transparent)]",
          "relative grid grid-cols-1 gap-x-12 gap-y-10 pt-5 pb-32 lg:grid-cols-[20rem_minmax(0,1fr)] lg:pt-6 lg:pb-20 xl:gap-x-18 short:pt-4",
        )}
      >
        <ProfileColumn portfolio={p} owner={owner} onAddVideo={() => setSheet("video")} />
        <div className="flex min-w-0 flex-col gap-9 lg:gap-12">
          {isOwner && <OwnerNote portfolio={p} asBrand={asBrand} className="hidden lg:-mb-6 lg:block" />}
          {owner && profile && <ProfileProgress creator={profile} onAddVideo={() => setSheet("video")} />}
          {showsBrands(p, { editing: owner }) && (
            <BrandsSection
              brands={p.brands}
              selected={brand?.id ?? null}
              onSelect={selectBrand}
              onAdd={canEdit ? () => setSheet("brand") : undefined}
              onEdit={canEdit ? editBrand : undefined}
            />
          )}
          <FoldersSection
            portfolio={p}
            editing={
              owner
                ? {
                    onNew: () => setSheet("folder"),
                    onCollab: (b) => (b ? editBrand(b) : setSheet("brand")),
                    onManage: (f, action) => {
                      setManaged(f);
                      setSheet(action);
                    },
                  }
                : undefined
            }
            query={query}
          />

          <section ref={grid} aria-labelledby="videos-title" className="scroll-mt-6">
            <SectionHead
              id="videos-title"
              title={title}
              count={list.length || undefined}
              action={
                <span className="flex shrink-0 items-baseline gap-5">
                  {brand && canEdit && brand.editable && (
                    <button type="button" className={TEXT_ACTION} onClick={() => editBrand(brand)}>
                      {t("owner.edit")}
                    </button>
                  )}
                  {showBest ? (
                    list.length > FIRST && (
                      <Link href={portfolioPath(c.handle, best!.slug) + query} className={TEXT_ACTION}>
                        {t("videos.seeAll")}
                      </Link>
                    )
                  ) : brand || best ? (
                    <button
                      type="button"
                      className={TEXT_ACTION}
                      onClick={() => setParams({ brand: null, videos: null })}
                    >
                      {best?.name ?? t("videos.all")}
                    </button>
                  ) : null}
                </span>
              }
            />
            <div className="mt-3.5">
              {shown.length > 0 || (owner && pending.length > 0) ? (
                <VideoGrid>
                  {owner &&
                    pending.map((url, i) => (
                      <li key={`pending-${i}-${url}`}>
                        <PendingTile />
                      </li>
                    ))}
                  {shown.map((v) => (
                    <li key={v.id}>
                      <VideoTile video={v} onOpen={video.open} />
                    </li>
                  ))}
                </VideoGrid>
              ) : owner && !p.videos.length ? (
                <FirstVideo onAdd={() => setSheet("video")} />
              ) : (
                <p className="text-muted-foreground">{t("videos.empty")}</p>
              )}
            </div>
            {showBest && p.videos.length > shown.length && (
              <div className="mt-6 flex justify-center">
                <Button variant="secondary" onClick={() => setParams({ videos: "all" })}>
                  {t("videos.showAll", { count: p.videos.length })}
                </Button>
              </div>
            )}
          </section>
        </div>
      </main>

      <VideoSheet
        videoId={video.videoId}
        videos={p.videos}
        brands={p.brands}
        editing={owner ? p : undefined}
        onClose={video.close}
      />
      {owner && (
        <>
          <AddPortfolioSheet open={sheet === "video"} onOpenChange={(o) => setSheet(o ? "video" : null)} />
          <FolderSheet portfolio={p} open={sheet === "folder"} onClose={close} />
          {managed && (
            <>
              <FolderSheet
                portfolio={p}
                folder={p.folders.find((f) => f.id === managed.id) ?? managed}
                open={sheet === "editFolder"}
                onClose={close}
              />
              <DeleteFolder folder={managed} open={sheet === "deleteFolder"} onClose={close} />
            </>
          )}
          <BrandSheet portfolio={p} open={sheet === "brand"} onClose={close} />
          {edited && (
            <BrandSheet
              portfolio={p}
              brand={p.brands.find((b) => b.id === edited.id) ?? edited}
              open={sheet === "editBrand"}
              onClose={close}
            />
          )}
        </>
      )}
    </div>
  );
}

/**
 * To the owner: whether brands can see the page yet and what to do about it, or, in the brand's view, that
 * this is how brands see it. Nothing to say: nothing shown.
 */
function OwnerNote({
  portfolio: p,
  asBrand,
  className,
}: {
  portfolio: Portfolio;
  asBrand: boolean;
  className?: string;
}) {
  const t = useTranslations("portfolio.owner");
  const tp = useTranslations("creator.public");
  const status = p.creator.review_status;
  if (status === "approved" && !asBrand) return null;
  const rejected = status === "rejected";
  const text = asBrand
    ? status === "approved"
      ? t("viewingAsBrand")
      : tp(rejected ? "previewRejected" : "previewPending")
    : // Without a video the profile isn't in review yet: say what gets it there instead.
      t(rejected ? "rejected" : p.videos.length ? "pending" : "incomplete");
  return (
    <p
      role="status"
      className={cn(
        "text-sm text-pretty",
        rejected && !asBrand ? "text-destructive" : "text-foreground/75",
        className,
      )}
    >
      <HugeiconsIcon
        icon={status === "approved" ? ViewIcon : rejected ? Alert02Icon : Clock01Icon}
        strokeWidth={2}
        className="mr-1.5 inline size-4 align-[-0.2em]"
      />
      {text}
    </p>
  );
}

/** The owner looks at the page as a brand, and back. Phones: the icon alone. */
function ViewSwitch({ asBrand, onSwitch }: { asBrand: boolean; onSwitch: () => void }) {
  const t = useTranslations("portfolio.owner");
  const label = asBrand ? t("backToEdit") : t("viewAsBrand");
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={onSwitch}
      aria-label={label}
      className="max-lg:size-10 max-lg:px-0"
    >
      <HugeiconsIcon icon={asBrand ? PencilEdit02Icon : ViewIcon} strokeWidth={2} data-icon="inline-start" />
      <span className="max-lg:hidden">{label}</span>
    </Button>
  );
}

function FirstVideo({ onAdd }: { onAdd: () => void }) {
  const t = useTranslations("portfolio");
  return (
    <button
      type="button"
      onClick={onAdd}
      className="flex w-full flex-col items-center rounded-[22px] bg-card px-6 py-12 text-center shadow-(--shadow-soft) ring-1 ring-foreground/[0.06] outline-none [transition:scale_160ms_var(--ease-out)] focus-visible:ring-4 focus-visible:ring-ring/25 active:scale-[0.99]"
    >
      <span className="flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand-ink">
        <HugeiconsIcon icon={VideoReplayIcon} strokeWidth={2} className="size-6" />
      </span>
      <span className="mt-4 text-lg font-semibold tracking-[-0.02em]">{t("videos.ownerEmptyTitle")}</span>
      <span className="mt-1 max-w-sm text-sm text-pretty text-muted-foreground">
        {t("videos.ownerEmptyBody")}
      </span>
    </button>
  );
}
