import type {
  Portfolio,
  PortfolioBrand,
  PortfolioFolder,
  PortfolioFolderPage,
  PortfolioVideo,
} from "@/schemas";
import { nameSlug, portfolioStats, sortVideos } from "./portfolio";

/**
 * Every rule about the folders and the brands row of a creator portfolio, in one place: which exist, who sees
 * them, what the "Portfoliolar" row shows and where an empty "Əməkdaşlıqlar" leads. The server, the pages and the samples
 * ask here; components only draw the answer. No I/O, unit-tested (portfolio-folders.test.ts).
 *
 * "Əməkdaşlıqlar" always exists. While no video is linked to a brand:
 * - the owner sees it as a placeholder with a "+", so they know it is there and how to fill it;
 * - brands and visitors (and the owner looking as a brand) don't see it.
 */

/** Where "Hamısı" and "Əməkdaşlıqlar" open: /@aysel/butun-videolar and /@aysel/emekdasliqlar. */
export const ALL_VIDEOS_SLUG = "butun-videolar";
export const COLLABS_SLUG = "emekdasliqlar";

/** Names a creator can't give their own folder: they would take the link of one of ours. */
export const isReservedFolderName = (name: string) =>
  [ALL_VIDEOS_SLUG, COLLABS_SLUG].includes(nameSlug(name));

const autoFolder = (
  kind: "all" | "collabs",
  name: string,
  slug: string,
  videos: PortfolioVideo[],
): PortfolioFolder => {
  const stats = portfolioStats(videos);
  return {
    id: kind,
    kind,
    name,
    slug,
    description: null,
    item_ids: sortVideos(videos, "new").map((v) => v.id),
    video_count: videos.length,
    total_views: stats.metric === "views" ? stats.total : null,
  };
};

/**
 * The folders that fill themselves, newest video first, always before the creator's own: "Hamısı" with every
 * video, and "Əməkdaşlıqlar" with the ones made for a brand. Both are always there, also empty. They are not
 * in the database, so they can't be renamed, reordered or deleted. The pages show their names in their own
 * language.
 */
export function autoFolders(videos: PortfolioVideo[]): PortfolioFolder[] {
  const collabs = videos.filter((v) => v.brand_ids.length > 0);
  return [
    autoFolder("all", "Hamısı", ALL_VIDEOS_SLUG, videos),
    autoFolder("collabs", "Əməkdaşlıqlar", COLLABS_SLUG, collabs),
  ];
}

export const isAutoFolder = (f: Pick<PortfolioFolder, "kind">) => f.kind === "all" || f.kind === "collabs";

/**
 * What anyone but the owner sees: no empty folders, and only brands with a video, because the video is
 * the proof (spec 5: brands are not verified).
 */
export function publicPortfolio(p: Portfolio): Portfolio {
  return {
    ...p,
    editable: false,
    folders: p.folders.filter((f) => f.video_count > 0),
    brands: p.brands.filter((b) => b.video_count > 0),
  };
}

/** One folder's page, cut out of the whole portfolio. null: no such folder. */
export function folderPage(p: Portfolio, slug: string): PortfolioFolderPage | null {
  const same = p.folders.filter((f) => f.slug === slug);
  // An empty "Əməkdaşlıqlar" doesn't take the link from a creator's own folder with videos in it.
  const folder = same.find((f) => f.video_count > 0) ?? same[0];
  if (!folder) return null;
  const byId = new Map(p.videos.map((v) => [v.id, v]));
  const videos = folder.item_ids.flatMap((id) => byId.get(id) ?? []);
  const brandIds = new Set(videos.flatMap((v) => v.brand_ids));
  return {
    creator: p.creator,
    totals: p.stats,
    folder,
    stats: { ...portfolioStats(videos), refreshed_at: p.stats.refreshed_at },
    videos,
    brands: p.brands.filter((b) => brandIds.has(b.id)),
  };
}

/**
 * What fills an empty "Əməkdaşlıqlar": choosing the videos of a brand the creator has already added, or, when
 * there is none (null), adding a brand.
 */
export const brandToFill = (p: Pick<Portfolio, "brands">): PortfolioBrand | null =>
  p.brands.find((b) => b.editable && b.video_count === 0) ?? null;

/**
 * Whether "Əməkdaşlıq etdiyi brendlər" is on the page. The owner always has it, without a brand as a "+" alone
 * (founder, 2026-12-31); brands and visitors only when there is a brand to show.
 */
export const showsBrands = (p: Portfolio, { editing }: { editing: boolean }): boolean =>
  p.brands.length > 0 || (editing && p.editable);

export type FolderCard =
  /** `manageable`: the owner's "⋯", only on folders of their own. */
  | { type: "folder"; folder: PortfolioFolder; manageable: boolean }
  /** "Əməkdaşlıqlar" while it is empty, with a "+". */
  | { type: "collabs-placeholder"; brand: PortfolioBrand | null }
  /** "Yeni portfolio". */
  | { type: "new" };

/**
 * The cards of the "Portfoliolar" row, in order. "Hamısı" has no card: all the videos are right below
 * (founder, 2026-12-28). `editing`: the owner on their own page, not looking as a brand.
 */
export function folderCards(p: Portfolio, { editing }: { editing: boolean }): FolderCard[] {
  // Without the tables in the database nothing can be added, so nothing invites to.
  const canEdit = editing && p.editable;
  // Asked by its videos, not by whether the folder is in the answer: an older cached one may not have it.
  const collabs = p.folders.find((f) => f.kind === "collabs" && f.video_count > 0);
  const own = p.folders.filter((f) => !isAutoFolder(f) && (editing || f.video_count > 0));
  return [
    ...(collabs
      ? [{ type: "folder" as const, folder: collabs, manageable: false }]
      : canEdit
        ? [{ type: "collabs-placeholder" as const, brand: brandToFill(p) }]
        : []),
    ...own.map((folder) => ({ type: "folder" as const, folder, manageable: canEdit })),
    ...(canEdit ? [{ type: "new" as const }] : []),
  ];
}
