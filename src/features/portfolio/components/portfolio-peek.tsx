"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { sortVideos } from "@/lib/portfolio";
import { showsBrands } from "@/lib/portfolio-folders";
import type { Portfolio } from "@/schemas";
import { useFolderName } from "../hooks";
import { Bio, Terms, Topics } from "./profile-column";
import { BrandsSection, FoldersSection, SectionHead, TEXT_ACTION } from "./sections";
import { StatsRow } from "./stats";
import { VideoSheet } from "./video-sheet";
import { VideoGrid, VideoTile } from "./video-tile";

/** Three rows on computers; the rest are one tap away. */
const FIRST = 9;

/**
 * The page at /@handle inside the applicant window (founder, 2026-12-28): the same sections, without the
 * photo, name and contact button, which the window has. A brand or a folder shows its videos right here and
 * a video opens over the window, so the brand never leaves the application. Nothing goes to the URL: the
 * window has its own. Keyed by the application by the caller.
 */
export function PortfolioPeek({ portfolio: p }: { portfolio: Portfolio }) {
  const t = useTranslations("portfolio");
  const nameOf = useFolderName();
  const [filter, setFilter] = useState<{ kind: "brand" | "folder"; id: string } | null>(null);
  const [all, setAll] = useState(false);
  const [video, setVideo] = useState<string | null>(null);
  const grid = useRef<HTMLElement>(null);

  const c = p.creator;
  const brand = filter?.kind === "brand" ? p.brands.find((b) => b.id === filter.id) : undefined;
  const folder = filter?.kind === "folder" ? p.folders.find((f) => f.id === filter.id) : undefined;
  const list = sortVideos(
    brand
      ? p.videos.filter((v) => v.brand_ids.includes(brand.id))
      : folder
        ? p.videos.filter((v) => folder.item_ids.includes(v.id))
        : p.videos,
  );
  const shown = all ? list : list.slice(0, FIRST);

  const select = (next: typeof filter) => {
    setFilter(next);
    setAll(false);
    if (!next) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() =>
      grid.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }),
    );
  };

  return (
    // Phones: the rows inside reach 20px out to the screen's edges and the window's padding is 16px.
    <div className="flex min-w-0 content-in flex-col gap-9 max-sm:px-1">
      {(c.bio || c.categories.length > 0 || p.stats.total != null) && (
        <div className="flex flex-col gap-5">
          <Topics categories={c.categories} className="justify-start" />
          {c.bio && <Bio text={c.bio} />}
          {p.stats.total != null && <StatsRow stats={p.stats} source />}
        </div>
      )}
      {showsBrands(p, { editing: false }) && (
        <BrandsSection
          brands={p.brands}
          selected={brand?.id ?? null}
          onSelect={(id) => select(id ? { kind: "brand", id } : null)}
        />
      )}
      <FoldersSection
        portfolio={p}
        selected={folder?.id ?? null}
        onOpen={(f) => select(f.id === folder?.id ? null : { kind: "folder", id: f.id })}
      />
      <section ref={grid} aria-labelledby="peek-videos" className="scroll-mt-4">
        <SectionHead
          id="peek-videos"
          title={
            brand
              ? t("brands.videosWith", { brand: brand.name })
              : folder
                ? nameOf(folder)
                : t("videos.title")
          }
          count={list.length || undefined}
          action={
            filter && (
              <button type="button" className={TEXT_ACTION} onClick={() => select(null)}>
                {t("videos.all")}
              </button>
            )
          }
        />
        <div className="mt-3.5">
          {shown.length > 0 ? (
            <VideoGrid narrow>
              {shown.map((v) => (
                <li key={v.id}>
                  <VideoTile video={v} onOpen={setVideo} />
                </li>
              ))}
            </VideoGrid>
          ) : (
            <p className="text-muted-foreground">{t("videos.empty")}</p>
          )}
        </div>
        {list.length > shown.length && (
          <div className="mt-6 flex justify-center">
            <Button variant="secondary" onClick={() => setAll(true)}>
              {t("videos.showAll", { count: list.length })}
            </Button>
          </div>
        )}
      </section>
      <Terms creator={c} chips />

      <VideoSheet videoId={video} videos={p.videos} brands={p.brands} onClose={() => setVideo(null)} />
    </div>
  );
}

/** Holds the place while the portfolio loads. */
export function PortfolioPeekSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-9">
      <div className="flex flex-col gap-4">
        <Skeleton className="h-6.5 w-56 rounded-full" />
        <Skeleton className="h-10 w-full rounded-[10px]" />
        <Skeleton className="h-11 w-3/4 rounded-[10px]" />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="aspect-[3/4] rounded-2xl max-lg:last:hidden" />
        ))}
      </div>
    </div>
  );
}
