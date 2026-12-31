"use client";

import { useParams } from "next/navigation";
import { useEffect } from "react";
import { useMyCreator } from "@/features/creators/hooks";
import { useMe } from "@/features/me/hooks";
import { useRouter } from "@/i18n/navigation";
import { portfolioPath } from "@/lib/portfolio";
import { folderPage, publicPortfolio } from "@/lib/portfolio-folders";
import { ownsPage, useMyPortfolio, usePortfolio, usePortfolioFolder, useShallowParams } from "../hooks";
import { FolderPage } from "./folder-page";
import { PortfolioPage } from "./portfolio-page";
import { PortfolioNotFound, PortfolioSkeleton } from "./status";

/**
 * Whose page it is and what they may see. Visitors read /api/creators/[handle]/portfolio (approved
 * creators; a brand also gets pending ones who applied to it). The owner always reads their own data, so
 * the page also works while the profile is being checked.
 */
function useViewer(handle: string) {
  const { data: me, isPending, isFetching } = useMe();
  // A creator without a profile may just have made one: the cached answer is a moment old, wait for the next.
  const stale = isFetching && me?.role === "creator" && !me.creator;
  return {
    ready: !isPending && !stale,
    viewerId: me?.id ?? null,
    isOwner: ownsPage(me, handle),
  };
}

export function PortfolioView() {
  const { handle } = useParams<{ handle: string }>();
  const { ready, viewerId, isOwner } = useViewer(handle);
  const mine = useMyPortfolio(ready && isOwner);
  const pub = usePortfolio(handle, viewerId, ready && !isOwner);
  // What the owner's profile misses is on the page too: both come in at once, so nothing jumps.
  const profile = useMyCreator(ready && isOwner);
  const q = isOwner ? mine : pub;
  if (q.data && !(isOwner && profile.isPending))
    return <PortfolioPage portfolio={q.data} isOwner={isOwner} />;
  if (q.isError) return <PortfolioNotFound />;
  return <PortfolioSkeleton />;
}

export function PortfolioFolderView() {
  const { handle, folder } = useParams<{ handle: string; folder: string }>();
  const { ready, viewerId, isOwner } = useViewer(handle);
  const [params] = useShallowParams();
  const router = useRouter();
  const mine = useMyPortfolio(ready && isOwner);
  // Looking as a brand, the owner gets no empty folder either: the public read says what brands get instead.
  const asBrand = params.get("view") === "public";
  const seen = mine.data && asBrand ? publicPortfolio(mine.data) : mine.data;
  const own = seen ? folderPage(seen, folder.toLowerCase()) : null;
  // The owner opening a link from before a rename: only the public read knows the old names.
  const pub = usePortfolioFolder(handle, folder, viewerId, ready && (!isOwner || (!!mine.data && !own)));
  const page = own ?? pub.data;

  // An old link answers with the folder under its current name: show that address.
  const slug = page?.folder.slug;
  const moved = !!slug && slug !== folder.toLowerCase();
  useEffect(() => {
    if (moved) router.replace(portfolioPath(handle, slug) + (asBrand ? "?view=public" : ""));
  }, [moved, handle, slug, asBrand, router]);

  if (page) return <FolderPage page={page} editing={own && !asBrand ? mine.data : undefined} />;
  if (pub.isError || mine.isError) return <PortfolioNotFound handle={handle} />;
  return <PortfolioSkeleton folder />;
}
