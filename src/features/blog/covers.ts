import {
  Agreement01Icon,
  Analytics01Icon,
  ArrowDataTransferHorizontalIcon,
  Camera01Icon,
  CheckListIcon,
  FolderLibraryIcon,
  GitCompareIcon,
  Megaphone01Icon,
  PlayCircleIcon,
  Restaurant01Icon,
  Tag01Icon,
  UserGroupIcon,
  UserSearch01Icon,
} from "@hugeicons/core-free-icons";

/** Who an article is for. Labels: `seo.blog.topics.*`. */
export const BLOG_TOPICS = ["basics", "brands", "creators"] as const;
export type BlogTopic = (typeof BLOG_TOPICS)[number];

export type CoverTone = "brand" | "sun" | "mint" | "sky" | "rose";

/**
 * Each article's topic and banner (a joy-tint panel with an icon tile and floating chips, like a
 * piece of product UI). Keyed by post id (content/blog/<id>), the same in every language; chip
 * texts are language-neutral on purpose.
 */
export const POST_COVERS: Record<
  string,
  { topic: BlogTopic; tone: CoverTone; icon: typeof PlayCircleIcon; chips: [string, string] }
> = {
  "what-is-ugc": { topic: "basics", tone: "brand", icon: PlayCircleIcon, chips: ["#ugc", "Reels"] },
  "find-creators": { topic: "brands", tone: "sky", icon: UserSearch01Icon, chips: ["@aysel", "24K"] },
  "influencer-prices": { topic: "brands", tone: "sun", icon: Tag01Icon, chips: ["150 AZN", "Reels × 2"] },
  "become-creator": { topic: "creators", tone: "sky", icon: Camera01Icon, chips: ["Stories", "1.2K"] },
  barter: { topic: "creators", tone: "brand", icon: ArrowDataTransferHorizontalIcon, chips: ["🎁", "Reels"] },
  "creator-brief": { topic: "brands", tone: "rose", icon: CheckListIcon, chips: ["✓ 15s", "✓ #ad"] },
  "micro-influencers": { topic: "basics", tone: "mint", icon: UserGroupIcon, chips: ["5K", "12K"] },
  "ugc-vs-influencer": { topic: "basics", tone: "rose", icon: GitCompareIcon, chips: ["UGC", "24K"] },
  "ugc-ads": { topic: "brands", tone: "brand", icon: Megaphone01Icon, chips: ["9:16", "Ads"] },
  "measure-results": { topic: "brands", tone: "mint", icon: Analytics01Icon, chips: ["UTM", "BAKU10"] },
  "restaurant-creators": {
    topic: "brands",
    tone: "sun",
    icon: Restaurant01Icon,
    chips: ["📍 Bakı", "Reels"],
  },
  "creator-portfolio": {
    topic: "creators",
    tone: "mint",
    icon: FolderLibraryIcon,
    chips: ["Media kit", "× 6"],
  },
  "first-brand-deal": { topic: "creators", tone: "sun", icon: Agreement01Icon, chips: ["DM", "✓"] },
};

export const DEFAULT_COVER = POST_COVERS["what-is-ugc"];

/** Reading order on /blog: the basics first, then brand guides, then creator guides. */
export const POST_ORDER = [
  "what-is-ugc",
  "ugc-vs-influencer",
  "find-creators",
  "influencer-prices",
  "creator-brief",
  "micro-influencers",
  "ugc-ads",
  "measure-results",
  "restaurant-creators",
  "become-creator",
  "creator-portfolio",
  "first-brand-deal",
  "barter",
];
export const byPostOrder = (a: { id: string }, b: { id: string }) =>
  (POST_ORDER.indexOf(a.id) + 1 || 99) - (POST_ORDER.indexOf(b.id) + 1 || 99);

export const topicOf = (id: string): BlogTopic => (POST_COVERS[id] ?? DEFAULT_COVER).topic;
