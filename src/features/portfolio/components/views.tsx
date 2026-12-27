"use client";

import { useParams } from "next/navigation";
import { useEffect } from "react";
import { useMe } from "@/features/me/hooks";
import { useRouter } from "@/i18n/navigation";
import { folderPage, portfolioPath } from "@/lib/portfolio";
import { useMyPortfolio, usePortfolio, usePortfolioFolder, useShallowParams } from "../hooks";
import { FolderPage } from "./folder-page";
import { PortfolioPage } from "./portfolio-page";
import { PortfolioNotFound, PortfolioSkeleton } from "./status";

/**
 * Whose page it is and what they may see. Visitors read /api/creators/[handle]/portfolio (approved
 * creators; a brand also gets pending ones who applied to it). The owner always reads their own data, so
 * the page also works while the profile is being checked.
 */
function useViewer(handle: string) {
  const { data: me, isPending } = useMe();
  return {
    ready: !isPending,
    viewerId: me?.id ?? null,
    isOwner: me?.role === "creator" && me.creator?.handle?.toLowerCase() === handle.toLowerCase(),
  };
}

export function PortfolioView() {
  const { handle } = useParams<{ handle: string }>();
  const { ready, viewerId, isOwner } = useViewer(handle);
  const mine = useMyPortfolio(ready && isOwner);
  const pub = usePortfolio(handle, viewerId, ready && !isOwner);
  const q = isOwner ? mine : pub;
  if (q.data) return <PortfolioPage portfolio={q.data} isOwner={isOwner} />;
  if (q.isError) return <PortfolioNotFound />;
  return <PortfolioSkeleton />;
}

export function PortfolioFolderView() {
  const { handle, folder } = useParams<{ handle: string; folder: string }>();
  const { ready, viewerId, isOwner } = useViewer(handle);
  const [params] = useShallowParams();
  const router = useRouter();
  const mine = useMyPortfolio(ready && isOwner);
  const own = mine.data ? folderPage(mine.data, folder.toLowerCase()) : null;
  // The owner opening a link from before a rename: only the public read knows the old names.
  const pub = usePortfolioFolder(handle, folder, viewerId, ready && (!isOwner || (!!mine.data && !own)));
  const page = own ?? pub.data;

  // An old link answers with the folder under its current name: show that address.
  const slug = page?.folder.slug;
  const moved = !!slug && slug !== folder.toLowerCase();
  useEffect(() => {
    if (moved) router.replace(portfolioPath(handle, slug));
  }, [moved, handle, slug, router]);

  if (page)
    return (
      <FolderPage page={page} editing={own && params.get("view") !== "public" ? mine.data : undefined} />
    );
  if (pub.isError || mine.isError) return <PortfolioNotFound handle={handle} />;
  return <PortfolioSkeleton folder />;
}
