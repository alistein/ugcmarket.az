/** The daily cron re-checks numbers older than this: monthly, to save Apify credit (founders, 2026-12-27). */
export const STALE_MS = 30 * 24 * 60 * 60 * 1000;
/** After a failed attempt, the cron waits this long before retrying. */
export const RETRY_MS = 24 * 60 * 60 * 1000;

const age = (iso: string, now: number) => now - new Date(iso).getTime();

/** Never checked, or older than a month; and not attempted in the last day. */
export const isStale = (fetched: string | null, attempted: string | null, now: number) =>
  (!fetched || age(fetched, now) > STALE_MS) && (!attempted || age(attempted, now) > RETRY_MS);

/**
 * A portfolio post is due when its numbers are a month old, or when it has numbers but no cover
 * (copying the cover failed): that one is retried daily instead of waiting a month.
 */
export function isPostDue(
  st: { fetched_at: string | null; attempted_at: string | null; thumbnail_url: string | null } | undefined,
  now: number,
) {
  if (!st) return true;
  const retryable = !st.attempted_at || age(st.attempted_at, now) > RETRY_MS;
  if (st.fetched_at && !st.thumbnail_url && retryable) return true;
  return isStale(st.fetched_at, st.attempted_at, now);
}
