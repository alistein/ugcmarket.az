import type { ApplicationPost } from "@/schemas";

/** A `post_submissions` row as read (the new columns are absent before the migration). */
export type PostRow = {
  id: string;
  application_id: string;
  url: string;
  created_at: string;
  views: number | null;
  likes: number | null;
  comments: number | null;
  posted_at: string | null;
  thumbnail_url?: string | null;
  stats_at?: string | null;
  portfolio_item_id?: string | null;
  seen_by_brand_at?: string | null;
  self_reported?: boolean;
};

export type LinkedStats = {
  views: number | null;
  likes: number | null;
  comments: number | null;
  posted_at: string | null;
  thumbnail_url: string | null;
  fetched_at: string | null;
};

/**
 * One post as the screens see it. While the portfolio item exists its live stats win (no stats row yet:
 * no numbers); once it is gone the snapshot columns stand. Old self-reported rows keep their numbers;
 * a link sent before the migration has none.
 */
export function toApplicationPost(
  p: PostRow,
  linked: { exists: boolean; stats: LinkedStats | null },
): ApplicationPost {
  const live = linked.exists;
  const st = linked.stats;
  const unread = p.self_reported === false; // legacy read of a link-only post
  return {
    id: p.id,
    url: p.url,
    created_at: p.created_at,
    thumbnail_url: (live ? st?.thumbnail_url : null) ?? p.thumbnail_url ?? null,
    views: live ? (st?.views ?? null) : unread ? null : p.views,
    likes: live ? (st?.likes ?? null) : unread ? null : p.likes,
    comments: live ? (st?.comments ?? null) : unread ? null : p.comments,
    posted_at: live ? (st?.posted_at ?? null) : p.posted_at,
    stats_at: live ? (st?.fetched_at ?? null) : (p.stats_at ?? null),
    in_portfolio: live,
    seen_by_brand_at: p.seen_by_brand_at ?? null,
  };
}
