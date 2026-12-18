/**
 * Counts from providers. Instagram (through Apify) answers -1 when a creator hides their like
 * counts, and providers can send other junk; our tables only take counts >= 0 (check constraints),
 * so one -1 used to fail the whole write. Anything that isn't a real count is unknown: null.
 * No "server-only" here, so the rules are unit-tested.
 */
export function count(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : null;
}

/** Averages over posts that actually report the metric (hidden or missing values are skipped). */
export function average(values: unknown[]): number | null {
  const nums = values.map(count).filter((v): v is number => v !== null);
  return nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : null;
}

type RecentCounts = { views: number | null; likes: number | null; comments: number | null };
type ProfileCounts = {
  followers: number | null;
  posts: number | null;
  avg_views: number | null;
  avg_likes: number | null;
  recent?: RecentCounts[] | null;
};

/** A profile result with every count cleaned. Also for cache rows written before this rule. */
export function cleanProfileCounts<T extends ProfileCounts>(p: T): T & { recent: NonNullable<T["recent"]> } {
  return {
    ...p,
    followers: count(p.followers),
    posts: count(p.posts),
    avg_views: count(p.avg_views),
    avg_likes: count(p.avg_likes),
    recent: (p.recent ?? []).map((r) => ({
      ...r,
      views: count(r.views),
      likes: count(r.likes),
      comments: count(r.comments),
    })) as NonNullable<T["recent"]>,
  };
}

type PostCounts = { views: number | null; likes: number | null; comments: number | null };

/** A post result with every count cleaned. Also for cache rows written before this rule. */
export function cleanPostCounts<T extends PostCounts>(p: T): T {
  return { ...p, views: count(p.views), likes: count(p.likes), comments: count(p.comments) };
}
