"use client";

import {
  Add01Icon,
  ArrowLeft01Icon,
  DashboardSquare01Icon,
  PencilEdit02Icon,
  Share08Icon,
  Tick02Icon,
  VideoReplayIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CreatorTabBar } from "@/components/shared/creator-tab-bar";
import { NamedAvatar } from "@/components/shared/named-avatar";
import { Button } from "@/components/ui/button";
import { AddPortfolioSheet } from "@/features/creators/components/portfolio-editor";
import { usePendingPortfolioUrls } from "@/features/creators/hooks";
import { CreatorChatProvider } from "@/features/chat/creator-chat-provider";
import { useMe } from "@/features/me/hooks";
import { Link, useRouter } from "@/i18n/navigation";
import { portfolioPath, sortVideos } from "@/lib/portfolio";
import { brandToFill, isAutoFolder } from "@/lib/portfolio-folders";
import { cn } from "@/lib/utils";
import {
  type Portfolio,
  PORTFOLIO_SORTS,
  type PortfolioBrand,
  type PortfolioFolderPage as FolderData,
  type PortfolioSort,
} from "@/schemas";
import { ownsPage, useCount, useFolderName, useShallowParams, useShareLink, useVideoParam } from "../hooks";
import { BrandSheet } from "./brand-sheet";
import { ContactButton } from "./contact";
import { PortfolioCover } from "./cover";
import { FolderSheet } from "./folder-sheet";
import { CopyLink, PAGE } from "./nav";
import { SectionHead } from "./sections";
import { VerifiedBadge } from "./verified-badge";
import { VideoSheet } from "./video-sheet";
import { PendingTile, VideoGrid, VideoTile } from "./video-tile";

const CIRCLE =
  "flex size-11 shrink-0 press items-center justify-center rounded-full bg-card/80 text-foreground shadow-(--shadow-soft) backdrop-blur-md outline-none focus-visible:ring-4 focus-visible:ring-ring/25";

/**
 * /@handle/folder: a selection made for one pitch, with its own link. The creator is at the top (computers: in
 * the bar), then the folder; the large numbers are counted from this folder's videos only.
 */
export function FolderPage({
  page,
  editing,
}: {
  page: FolderData;
  /** The owner's whole portfolio, on their own page. */
  editing?: Portfolio;
}) {
  const t = useTranslations("portfolio");
  const count = useCount();
  const router = useRouter();
  const [params, setParams] = useShallowParams();
  const video = useVideoParam();
  const [sheet, setSheet] = useState<"edit" | "video" | "brand" | "editBrand" | null>(null);
  // The brand whose videos are being chosen. Kept while its window closes.
  const [edited, setEdited] = useState<PortfolioBrand | null>(null);
  const pending = usePendingPortfolioUrls();
  const { data: me } = useMe();
  const { creator: c, folder: f, stats: s, totals } = page;
  const name = useFolderName()(f);
  // "Hamısı" and "Əməkdaşlıqlar" fill themselves: nothing in them to choose, rename or delete. What the owner
  // can do there is add what they are made of.
  const all = f.kind === "all";
  const action = all
    ? ({ sheet: "video", icon: VideoReplayIcon, label: "owner.addVideo" } as const)
    : f.kind === "collabs"
      ? ({ sheet: "brand", icon: Add01Icon, label: "owner.addBrand" } as const)
      : ({ sheet: "edit", icon: PencilEdit02Icon, label: "owner.edit" } as const);
  // What an empty folder needs first.
  const toFill = editing && f.kind === "collabs" ? brandToFill(editing) : null;
  const fill =
    f.kind === "collabs"
      ? toFill
        ? ({ sheet: "editBrand", label: "folderPage.chooseVideos" } as const)
        : ({ sheet: "brand", label: "owner.addBrand" } as const)
      : editing?.videos.length
        ? ({ sheet: "edit", label: "folderPage.chooseVideos" } as const)
        : ({ sheet: "video", label: "owner.addVideo" } as const);
  const link = useShareLink({ handle: c.handle, folder: f.slug, title: `${name} · ${c.display_name}` });
  // The owner looking as a brand stays in that view on the way back.
  const home = portfolioPath(c.handle) + (params.get("view") === "public" ? "?view=public" : "");
  const sort: PortfolioSort = params.get("sort") === "new" ? "new" : "views";
  const videos = sortVideos(page.videos, sort);

  const facts = [
    c.instagram?.followers != null && t("folderPage.followersShort", { n: count(c.instagram.followers) }),
    totals.metric === "views" && totals.total != null && `${count(totals.total)} ${t("stats.views.total")}`,
  ].filter((x): x is string => !!x);
  const metrics = [
    s.total != null && {
      value: count(s.total),
      label: t(s.metric === "views" ? "sheet.views" : "sheet.likes"),
    },
    s.average != null && { value: count(s.average), label: t(`stats.${s.metric}.average`) },
    s.video_count > 0 && {
      value: String(s.video_count),
      label: t("stats.videos", { count: s.video_count }),
    },
  ].filter((m) => !!m);

  const who = (
    <Link
      href={home}
      className="group flex min-w-0 items-center gap-3.5 rounded-2xl text-left outline-none focus-visible:ring-4 focus-visible:ring-ring/25"
    >
      <NamedAvatar
        name={c.display_name}
        src={c.avatar_url}
        className="size-16 lg:size-11"
        fallbackClassName="text-xl lg:text-xs"
      />
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 text-[1.375rem] leading-tight font-bold tracking-[-0.025em] lg:text-base lg:leading-normal lg:font-semibold lg:tracking-[-0.01em]">
          <span className="min-w-0 truncate">{c.display_name}</span>
          <VerifiedBadge status={c.review_status} />
        </span>
        {/* Phones: no @handle, so the numbers fit on one line. */}
        <span className="mt-0.5 line-clamp-2 text-sm leading-snug text-foreground/60 lg:mt-0 lg:line-clamp-1 lg:text-[13px]">
          {facts.length > 0 ? (
            <>
              <span className="hidden lg:inline">@{c.handle} · </span>
              {facts.join(" · ")}
            </>
          ) : (
            `@${c.handle}`
          )}
        </span>
      </span>
    </Link>
  );

  return (
    <div className="relative min-h-dvh bg-background">
      <PortfolioCover images={sortVideos(page.videos).map((v) => v.cover_url)} />
      <header className={cn(PAGE, "relative z-10 flex items-center gap-3 pt-4 lg:pt-7")}>
        <Link href={home} aria-label={t("folderPage.back")} className={CIRCLE}>
          <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} className="size-5" />
        </Link>
        <div className="hidden min-w-0 flex-1 lg:block">{who}</div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <CopyLink handle={c.handle} folder={f.slug} title={name} className="hidden lg:flex" />
          <button
            type="button"
            onClick={link.share}
            aria-label={t("share")}
            className={cn(CIRCLE, "lg:hidden")}
          >
            <HugeiconsIcon icon={link.copied ? Tick02Icon : Share08Icon} strokeWidth={2} className="size-5" />
          </button>
          {editing ? (
            <Button
              variant="outline"
              className="font-semibold lg:px-5"
              onClick={() => setSheet(action.sheet)}
            >
              <HugeiconsIcon icon={action.icon} strokeWidth={2} data-icon="inline-start" />
              {t(action.label)}
            </Button>
          ) : (
            <ContactButton creator={c} folder={f.slug} className="hidden lg:inline-flex lg:px-6" />
          )}
        </div>
      </header>
      {me?.role === "creator" && me.creator && (
        <CreatorChatProvider>
          <CreatorTabBar onProfile={ownsPage(me, c.handle)} />
        </CreatorChatProvider>
      )}

      <main className={cn(PAGE, "relative pt-6 pb-28 lg:pt-14 lg:pb-20")}>
        {/* Phones (founders, 2026-12-28): whose work it is and how to reach them come first. */}
        <div className="mb-9 grid gap-4 lg:hidden">
          {who}
          {!editing && <ContactButton creator={c} folder={f.slug} className="h-12 w-full" />}
        </div>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-medium text-foreground/60">
              <HugeiconsIcon icon={DashboardSquare01Icon} strokeWidth={2} className="size-4" />
              {t("folderPage.eyebrow")}
            </p>
            <h1 className="mt-2 text-[2.125rem] leading-[1.05] font-bold tracking-[-0.035em] text-balance break-words lg:text-[3.5rem] lg:tracking-[-0.04em]">
              {name}
            </h1>
            {f.description && (
              <p className="mt-2 max-w-2xl text-pretty break-words text-foreground/70 lg:mt-3 lg:text-[17px]">
                {f.description}
              </p>
            )}
          </div>
          {metrics.length > 0 && (
            <dl className="flex shrink-0 flex-wrap gap-x-6 gap-y-3 lg:gap-x-12">
              {metrics.map((m) => (
                <div key={m.label} className="flex flex-col-reverse">
                  <dt className="text-[13px] text-foreground/60 lg:text-sm">{m.label}</dt>
                  <dd className="text-[1.625rem] leading-tight font-bold tracking-[-0.035em] tabular-nums lg:text-4xl">
                    {m.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        <section aria-labelledby="folder-videos" className="mt-9 lg:mt-14">
          <SectionHead
            id="folder-videos"
            title={
              all ? (
                t("videos.title")
              ) : (
                <>
                  <span className="sm:hidden">{t("videos.title")}</span>
                  <span className="hidden sm:inline">{t("videos.all")}</span>
                </>
              )
            }
            count={videos.length || undefined}
            action={
              videos.length > 1 && (
                <div role="group" aria-label={t("videos.sort")} className="flex shrink-0 gap-1">
                  {PORTFOLIO_SORTS.map((x) => (
                    <button
                      key={x}
                      type="button"
                      aria-pressed={sort === x}
                      onClick={() => setParams({ sort: x === "views" ? null : x })}
                      className={cn(
                        "relative h-8 press rounded-full px-3 text-[13px] font-medium outline-none after:absolute after:inset-x-0 after:-inset-y-1.5 focus-visible:ring-4 focus-visible:ring-ring/25",
                        sort === x ? "bg-foreground text-background" : "bg-card/70 text-foreground",
                      )}
                    >
                      {t(x === "views" ? "videos.sortViews" : "videos.sortNew")}
                    </button>
                  ))}
                </div>
              )
            }
          />
          <div className="mt-3.5">
            {videos.length > 0 || (editing && pending.length > 0) ? (
              <VideoGrid wide>
                {editing &&
                  pending.map((url, i) => (
                    <li key={`pending-${i}-${url}`}>
                      <PendingTile />
                    </li>
                  ))}
                {videos.map((v) => (
                  <li key={v.id}>
                    <VideoTile video={v} onOpen={video.open} />
                  </li>
                ))}
              </VideoGrid>
            ) : (
              <div className="grid justify-items-start gap-4">
                <p className="max-w-md text-pretty text-muted-foreground">
                  {t(editing ? "folderPage.ownerEmpty" : "folderPage.empty")}
                </p>
                {editing && (
                  <Button
                    onClick={() => {
                      setEdited(toFill);
                      setSheet(fill.sheet);
                    }}
                  >
                    {t(fill.label)}
                  </Button>
                )}
              </div>
            )}
          </div>
        </section>
      </main>

      <VideoSheet
        videoId={video.videoId}
        videos={page.videos}
        brands={page.brands}
        editing={editing}
        onClose={video.close}
      />
      {editing && (
        <>
          {!isAutoFolder(f) && (
            <FolderSheet
              portfolio={editing}
              folder={f}
              open={sheet === "edit"}
              onClose={() => setSheet(null)}
              onSaved={(saved) => {
                if (saved.slug !== f.slug) router.replace(portfolioPath(c.handle, saved.slug));
              }}
              onDeleted={() => router.replace(portfolioPath(c.handle))}
            />
          )}
          <AddPortfolioSheet
            open={sheet === "video"}
            onOpenChange={(o) => setSheet(o ? "video" : null)}
            folderIds={isAutoFolder(f) ? undefined : [f.id]}
          />
          <BrandSheet portfolio={editing} open={sheet === "brand"} onClose={() => setSheet(null)} />
          {edited && (
            <BrandSheet
              portfolio={editing}
              brand={editing.brands.find((b) => b.id === edited.id) ?? edited}
              open={sheet === "editBrand"}
              onClose={() => setSheet(null)}
            />
          )}
        </>
      )}
    </div>
  );
}
