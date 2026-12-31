import { z } from "zod";
import { isReservedFolderName } from "@/lib/portfolio-folders";
import { SocialUsername } from "./creator";

/**
 * Creator portfolio (spec docs/specs/creator-portfolio.md): the public page at /@handle, its folders
 * ("portfoliolar", each with its own link) and the brands the creator worked with.
 * Inputs are shared by the owner's forms and /api/creators/me/portfolio*; the types are what both the
 * public and the owner's reads answer with.
 */

export const FOLDER_NAME_MAX = 40;
export const FOLDER_DESCRIPTION_MAX = 200;
export const BRAND_NAME_MAX = 80;

/** Ids of portfolio videos, in the order they should show. */
const ItemIds = z
  .array(z.uuid())
  .max(1000)
  .transform((ids) => [...new Set(ids)]);

const folderShape = {
  name: z
    .string()
    .trim()
    .min(1, "validation.required")
    .max(FOLDER_NAME_MAX, "validation.tooLong")
    // Taken by the folders that make themselves.
    .refine((v) => !isReservedFolderName(v), "validation.folderName"),
  description: z
    .string()
    .trim()
    .max(FOLDER_DESCRIPTION_MAX, "validation.tooLong")
    .transform((v) => v || null)
    .nullable(),
  item_ids: ItemIds,
};

export const FolderInput = z.object({
  name: folderShape.name,
  description: folderShape.description.optional(),
  item_ids: folderShape.item_ids.optional(),
});
export type FolderInput = z.input<typeof FolderInput>;

/** Omitted fields stay as they are; `item_ids` replaces the folder's videos. */
export const FolderUpdate = z.object(folderShape).partial();
export type FolderUpdate = z.input<typeof FolderUpdate>;

/** Paths on instagram.com that are not accounts: a pasted Reel link must not become the brand "reel". */
const NOT_ACCOUNTS = new Set([
  "p",
  "reel",
  "reels",
  "tv",
  "stories",
  "explore",
  "share",
  "accounts",
  "direct",
]);

/** A brand's Instagram: its profile link, "@name" or "name". Lowercased, as Instagram treats it. */
export const InstagramAccount = z
  .string()
  .trim()
  .min(1, "validation.required")
  .max(300, "validation.tooLong")
  // People paste links without "https://".
  .transform((v) => v.replace(/^(www\.)?instagram\.com\//i, "https://instagram.com/"))
  .pipe(SocialUsername)
  .transform((v) => v.toLowerCase())
  .refine((v) => /^[a-z0-9._]{1,30}$/.test(v), "validation.socialHandle")
  .refine((v) => !NOT_ACCOUNTS.has(v), "validation.brandAccount");

export const PortfolioBrandInput = z.object({
  instagram: InstagramAccount,
  item_ids: ItemIds.optional(),
});
export type PortfolioBrandInput = z.input<typeof PortfolioBrandInput>;

export const PortfolioBrandUpdate = z
  .object({
    name: z.string().trim().min(1, "validation.required").max(BRAND_NAME_MAX, "validation.tooLong"),
    item_ids: ItemIds,
  })
  .partial();
export type PortfolioBrandUpdate = z.input<typeof PortfolioBrandUpdate>;

/** One video: its name, the folders it is in and the brands it was made for. */
export const PortfolioItemUpdate = z
  .object({
    title: z
      .string()
      .trim()
      .max(100, "validation.tooLong")
      .transform((v) => v || null)
      .nullable(),
    folder_ids: ItemIds,
    brand_ids: ItemIds,
  })
  .partial();
export type PortfolioItemUpdate = z.input<typeof PortfolioItemUpdate>;

/** Folder grid order (`?sort=`). Most viewed is the default and stays out of the URL. */
export const PORTFOLIO_SORTS = ["views", "new"] as const;
export type PortfolioSort = (typeof PORTFOLIO_SORTS)[number];

// ── What the reads answer with ───────────────────────────────────────────

/**
 * "all" and "collabs" are made from the videos (lib/portfolio-folders.ts). The others are the three folders creators started
 * with until 2026-12-28: whoever had changed one keeps it as their own.
 */
export type FolderKind = "all" | "collabs" | "best" | "brands" | "personal";

export type PortfolioCreator = {
  id: string;
  handle: string;
  display_name: string;
  avatar_url: string | null;
  city: string;
  bio: string | null;
  /** In the order of the site's topic list (that is how they are saved): the first three are shown, the rest fold into "+N". */
  categories: string[];
  shoot_options: string[];
  paid_open: boolean;
  barter_open: boolean;
  repost_open: boolean;
  review_status: "pending" | "approved" | "rejected";
  /** Their Instagram account and followers (null: not known yet). */
  instagram: { handle: string; followers: number | null } | null;
};

export type PortfolioVideo = {
  id: string;
  url: string;
  network: "instagram" | "tiktok" | "youtube";
  /** The name the creator gave it, else the start of its caption, else null. */
  title: string | null;
  /** Only what the creator typed: the edit form starts from it. */
  own_title: string | null;
  caption: string | null;
  cover_url: string | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  duration_seconds: number | null;
  posted_at: string | null;
  added_at: string;
  /** Someone else's post, neither theirs nor one of their brands': no numbers, not counted. */
  foreign: boolean;
  /**
   * On the page of a brand in their portfolio: its views are the brand's audience. They show on the video
   * and are left out of every total (founder, 2026-12-28).
   */
  brand_page: boolean;
  /** Made in a collaboration that started on UGCMarket. */
  via_ugcmarket: boolean;
  brand_ids: string[];
};

export type PortfolioBrand = {
  id: string;
  name: string;
  avatar_url: string | null;
  /** Instagram username; null for a brand known only from a UGCMarket collaboration. */
  handle: string | null;
  via_ugcmarket: boolean;
  /** Added by the creator, so they can rename or remove it. */
  editable: boolean;
  video_count: number;
};

export type PortfolioFolder = {
  id: string;
  kind: FolderKind | null;
  name: string;
  slug: string;
  description: string | null;
  /** Its videos in the creator's order. */
  item_ids: string[];
  video_count: number;
  total_views: number | null;
};

/**
 * Counted from the videos themselves, never typed in. Instagram doesn't always tell a video's views:
 * `measured` says how many of `video_count` the view numbers cover. With no views at all, `metric` is
 * "likes" and the same three numbers are likes. Videos on brands' pages (`on_brand_pages`) are in
 * `video_count` only.
 */
export type PortfolioStats = {
  metric: "views" | "likes";
  total: number | null;
  average: number | null;
  best: number | null;
  video_count: number;
  measured: number;
  on_brand_pages: number;
  /** When the newest of these numbers was read from Instagram. */
  refreshed_at: string | null;
};

export type Portfolio = {
  creator: PortfolioCreator;
  stats: PortfolioStats;
  videos: PortfolioVideo[];
  brands: PortfolioBrand[];
  folders: PortfolioFolder[];
  /** Folders and brands can be edited (false until the database has them). */
  editable: boolean;
};

export type PortfolioFolderPage = {
  creator: PortfolioCreator;
  /** The creator's whole portfolio, for the one-line header. */
  totals: PortfolioStats;
  folder: PortfolioFolder;
  stats: PortfolioStats;
  videos: PortfolioVideo[];
  brands: PortfolioBrand[];
};
