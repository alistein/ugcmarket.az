import type {
  Portfolio,
  PortfolioFolder,
  PortfolioFolderPage,
  PortfolioSort,
  PortfolioStats,
  PortfolioVideo,
} from "@/schemas";
import { splitLocale } from "./auth-routes";

/**
 * Pure rules of the creator portfolio, shared by the server (public reads) and the browser (the owner's
 * preview), so a brand and the creator can't see different numbers. Unit-tested.
 */

/** 1800000 → "1,8M", 18300 → "18,3K", 312000 → "312K". Comma decimals, a point in English. */
export function formatCount(n: number, locale: string): string {
  const short = (value: number, unit: string) => {
    const digits = value < 100 ? Math.round(value * 10) / 10 : Math.round(value);
    const text = String(digits);
    return (locale === "en" ? text : text.replace(".", ",")) + unit;
  };
  // The limits sit just under the next unit, so 999 960 is "1M" and never "1000K".
  if (n < 1000) return String(Math.round(n));
  if (n < 999_500) return short(n / 1000, "K");
  if (n < 999_500_000) return short(n / 1_000_000, "M");
  return short(n / 1_000_000_000, "B");
}

const TITLE_MAX = 80;

/** A video's name from its caption: the first line with words in it, without hashtags and mentions. */
export function captionTitle(caption: string | null | undefined): string | null {
  for (const line of (caption ?? "").split(/\r?\n/)) {
    const text = line
      .replace(/(^|\s)[#@][\p{L}\p{N}_.]+/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!/[\p{L}\p{N}]/u.test(text)) continue;
    if (text.length <= TITLE_MAX) return text;
    const cut = text.slice(0, TITLE_MAX);
    const space = cut.lastIndexOf(" ");
    return `${(space > TITLE_MAX / 2 ? cut.slice(0, space) : cut).replace(/[\s,.;:!?-]+$/, "")}…`;
  }
  return null;
}

/**
 * A brand's name from its Instagram display name: "Kenvue Azərbaycan | Rəsmi səhifə ✨" → "Kenvue
 * Azərbaycan". Without one, the username. The creator can rename it.
 */
export function brandName(displayName: string | null | undefined, handle: string): string {
  const text = (displayName ?? "")
    .split(/\s*(?:[|•·/]|\s[-–]\s)\s*/)[0]
    .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\u200d\ufe0f]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80)
    .trim();
  return /[\p{L}\p{N}]/u.test(text) ? text : handle;
}

type Counted = Pick<PortfolioVideo, "views" | "likes" | "foreign" | "brand_page">;

/** The four numbers of a portfolio or a folder. Only the creator's own: no brand's page, nobody else's post. */
export function portfolioStats(videos: Counted[]): Omit<PortfolioStats, "refreshed_at"> {
  const own = videos.filter((v) => !v.foreign && !v.brand_page);
  const metric = own.some((v) => v.views != null) || !own.some((v) => v.likes != null) ? "views" : "likes";
  const values = own.map((v) => v[metric]).filter((n): n is number => n != null);
  const total = values.length ? values.reduce((a, b) => a + b, 0) : null;
  return {
    metric,
    total,
    average: total == null ? null : Math.round(total / values.length),
    best: values.length ? Math.max(...values) : null,
    video_count: videos.length,
    measured: values.length,
    on_brand_pages: videos.filter((v) => v.brand_page).length,
  };
}

export const latestDate = (dates: (string | null)[]) =>
  dates.reduce<string | null>((a, b) => (b && (!a || b > a) ? b : a), null);

/** Whole days since a moment, by the calendar: 0 is today, 1 is yesterday. */
export function daysSince(iso: string, now = new Date()): number {
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.max(0, Math.round((day(now) - day(new Date(iso))) / 86_400_000));
}

const byNewest = (a: PortfolioVideo, b: PortfolioVideo) =>
  (b.posted_at ?? b.added_at).localeCompare(a.posted_at ?? a.added_at);

/** Most viewed first (then most liked, then newest), or newest first. Unknown numbers go last. */
export function sortVideos(videos: PortfolioVideo[], sort: PortfolioSort = "views"): PortfolioVideo[] {
  if (sort === "new") return [...videos].sort(byNewest);
  const n = (v: number | null) => v ?? -1;
  return [...videos].sort((a, b) => n(b.views) - n(a.views) || n(b.likes) - n(a.likes) || byNewest(a, b));
}

const LATIN: Record<string, string> = { ə: "e", ı: "i", ş: "s", ç: "c", ğ: "g", ö: "o", ü: "u" };

/** A link from a name, the way the database makes a folder's (public.slugify). Latin letters only. */
export const nameSlug = (name: string) =>
  name
    .toLocaleLowerCase("az")
    .replace(/[əışçğöü]/g, (c) => LATIN[c]!)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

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
 * video, and "Əməkdaşlıqlar" with the ones made for a brand, from the first such video on. They are not in the
 * database, so they can't be renamed, reordered or deleted. The pages show their names in their own language.
 * "Hamısı" has no card on the profile, only its page, for the links already sent (founder, 2026-12-28).
 */
export function autoFolders(videos: PortfolioVideo[]): PortfolioFolder[] {
  const collabs = videos.filter((v) => v.brand_ids.length > 0);
  return [
    autoFolder("all", "Hamısı", ALL_VIDEOS_SLUG, videos),
    ...(collabs.length ? [autoFolder("collabs", "Əməkdaşlıqlar", COLLABS_SLUG, collabs)] : []),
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
  const folder = p.folders.find((f) => f.slug === slug);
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
 * Where a portfolio link is served from: "/az/@aysel/gozellik" → "/az/creator/aysel/gozellik" (a folder
 * named "@x" is a parallel route in Next, so src/proxy.ts rewrites). Some apps escape the "@". null for
 * every other path.
 */
export function portfolioRoute(pathname: string): string | null {
  const { locale, path } = splitLocale(pathname);
  const m = locale && path.match(/^\/(?:@|%40)([^/]+)(?:\/([^/]+))?\/?$/);
  return m ? `/${locale}/creator/${m[1]}${m[2] ? `/${m[2]}` : ""}` : null;
}

/** "/@aysel" and "/@aysel/gozellik": the links creators share. */
export const portfolioPath = (handle: string, folder?: string) => `/@${handle}${folder ? `/${folder}` : ""}`;

/** The signed-in creator's own page: /@handle, or /me, which leads there once the handle is known. */
export const myPagePath = (handle: string | null | undefined) => (handle ? portfolioPath(handle) : "/me");
