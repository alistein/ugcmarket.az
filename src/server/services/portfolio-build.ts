import { captionTitle, latestDate, portfolioStats } from "@/lib/portfolio";
import { autoFolders } from "@/lib/portfolio-folders";
import {
  isEnabledNetwork,
  type FolderKind,
  type Portfolio,
  type PortfolioBrand,
  type PortfolioCreator,
  type PortfolioFolder,
  type PortfolioVideo,
} from "@/schemas";

/**
 * Database rows → the portfolio as the pages show it. No I/O and no "server-only", so the rules (whose
 * numbers count, which brands are the same one, what is "via UGCMarket") are unit-tested.
 */

type One<T> = T | T[] | null;
const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;
const one = <T>(v: One<T> | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

type ItemStats = {
  owner_handle: string | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  posted_at: string | null;
  fetched_at: string | null;
  thumbnail_url: string | null;
  caption: string | null;
  duration_seconds: number | null;
};

export type CreatorRow = Omit<PortfolioCreator, "instagram"> & {
  creator_socials: { network: string; handle: string; followers: number | null }[];
  creator_social_stats:
    { network: string; handle: string; followers: number | null; fetched_at: string | null }[] | null;
  portfolio_items: {
    id: string;
    url: string;
    network: PortfolioVideo["network"];
    title: string | null;
    created_at: string;
    portfolio_item_stats?: One<ItemStats>;
  }[];
};

export type FolderRow = {
  id: string;
  kind: string | null;
  name: string;
  slug: string;
  description: string | null;
  position: number;
  portfolio_folder_items: { portfolio_item_id: string; position: number }[];
};

export type BrandRow = {
  id: string;
  handle: string;
  name: string;
  avatar_url: string | null;
  brand_id: string | null;
  portfolio_brand_items: { portfolio_item_id: string }[];
};

/** A video of an accepted UGCMarket collaboration, and the brand it was for. */
export type CollabRow = {
  portfolio_item_id: string;
  brand: { id: string; name: string; logo_url: string | null };
};

export type PortfolioRows = {
  creator: CreatorRow;
  /** null: the tables aren't in the database yet. */
  folders: FolderRow[] | null;
  brands: BrandRow[] | null;
  collabs: CollabRow[];
};

export function buildPortfolio({ creator: c, folders, brands, collabs }: PortfolioRows): Portfolio {
  const social = c.creator_socials.find((s) => s.network === "instagram");
  const checked = c.creator_social_stats?.find(
    (s) =>
      s.network === "instagram" &&
      s.handle.toLowerCase() === social?.handle.toLowerCase() &&
      s.followers != null,
  );
  const own = new Map(c.creator_socials.map((s) => [s.network, s.handle.toLowerCase()]));
  const partners = new Set((brands ?? []).map((b) => b.handle));

  // Brands: the ones the creator added, then the ones UGCMarket knows about. One brand, one entry: a brand
  // they added that is also on UGCMarket keeps the creator's entry.
  const items = new Set(c.portfolio_items.filter((i) => isEnabledNetwork(i.network)).map((i) => i.id));
  type Entry = Omit<PortfolioBrand, "video_count"> & { items: Set<string> };
  const entries: Entry[] = (brands ?? []).map((b) => ({
    id: b.id,
    name: b.name,
    avatar_url: b.avatar_url,
    handle: b.handle,
    via_ugcmarket: false,
    editable: true,
    items: new Set(b.portfolio_brand_items.map((x) => x.portfolio_item_id).filter((id) => items.has(id))),
  }));
  const byPlatformBrand = new Map<string, Entry>();
  (brands ?? []).forEach((b, i) => {
    if (b.brand_id) byPlatformBrand.set(b.brand_id, entries[i]);
  });
  const viaUgcmarket = new Set<string>();
  for (const { portfolio_item_id: id, brand } of collabs) {
    if (!items.has(id)) continue;
    viaUgcmarket.add(id);
    let entry = byPlatformBrand.get(brand.id);
    if (!entry) {
      entry = {
        id: brand.id,
        name: brand.name,
        avatar_url: brand.logo_url,
        handle: null,
        via_ugcmarket: true,
        editable: false,
        items: new Set(),
      };
      entries.push(entry);
      byPlatformBrand.set(brand.id, entry);
    }
    entry.via_ugcmarket = true;
    entry.avatar_url ??= brand.logo_url;
    entry.items.add(id);
  }

  const refreshed: (string | null)[] = [];
  const videos = c.portfolio_items
    .filter((i) => items.has(i.id))
    .map((i): PortfolioVideo => {
      const st = one(i.portfolio_item_stats);
      const via_ugcmarket = viaUgcmarket.has(i.id);
      const owner = st?.owner_handle?.toLowerCase();
      // The totals count the creator's own posts and UGCMarket collaborations. A post on the page of a brand
      // in their portfolio shows its numbers and isn't counted (founder, 2026-12-28): they are the brand's
      // audience. Anyone else's viral Reel shows its cover, without numbers.
      const theirs = via_ugcmarket || (!!owner && owner === own.get(i.network));
      const brand_page = !!st?.fetched_at && !theirs && !!owner && partners.has(owner);
      const foreign = !!st?.fetched_at && !theirs && !brand_page;
      const numbers = st?.fetched_at && !foreign ? st : null;
      if (numbers && theirs) refreshed.push(numbers.fetched_at);
      return {
        id: i.id,
        url: i.url,
        network: i.network,
        title: i.title || captionTitle(st?.caption),
        own_title: i.title,
        caption: st?.caption ?? null,
        cover_url: st?.thumbnail_url ?? null,
        views: numbers?.views ?? null,
        likes: numbers?.likes ?? null,
        comments: numbers?.comments ?? null,
        duration_seconds: st?.duration_seconds == null ? null : Number(st.duration_seconds),
        posted_at: st?.posted_at ?? null,
        added_at: i.created_at,
        foreign,
        brand_page,
        via_ugcmarket,
        brand_ids: entries.filter((b) => b.items.has(i.id)).map((b) => b.id),
      };
    });
  const byId = new Map(videos.map((v) => [v.id, v]));
  const toFolder = (f: FolderRow): PortfolioFolder => {
    const item_ids = f.portfolio_folder_items
      .toSorted(byPosition)
      .map((x) => x.portfolio_item_id)
      .filter((id) => byId.has(id));
    const stats = portfolioStats(item_ids.map((id) => byId.get(id)!));
    return {
      id: f.id,
      kind: f.kind as FolderKind | null,
      name: f.name,
      slug: f.slug,
      description: f.description,
      item_ids,
      video_count: item_ids.length,
      total_views: stats.metric === "views" ? stats.total : null,
    };
  };

  return {
    creator: {
      id: c.id,
      handle: c.handle,
      display_name: c.display_name,
      avatar_url: c.avatar_url,
      city: c.city,
      bio: c.bio,
      categories: c.categories,
      shoot_options: c.shoot_options,
      paid_open: c.paid_open,
      barter_open: c.barter_open,
      repost_open: c.repost_open,
      review_status: c.review_status,
      instagram: social
        ? // The column's default 0 means "not known yet" (sign-up doesn't ask for the number).
          { handle: social.handle, followers: checked?.followers ?? (social.followers || null) }
        : null,
    },
    stats: { ...portfolioStats(videos), refreshed_at: latestDate(refreshed) },
    videos,
    brands: entries
      .map(({ items: linked, ...b }) => ({ ...b, video_count: linked.size }))
      .sort((a, b) => b.video_count - a.video_count || a.name.localeCompare(b.name, "az")),
    // "Hamısı" and "Əməkdaşlıqlar" first, then the creator's own in their order.
    folders: folders === null ? [] : [...autoFolders(videos), ...folders.toSorted(byPosition).map(toFolder)],
    editable: folders !== null && brands !== null,
  };
}
