import type { CampaignFilters } from "@/schemas";

/**
 * Query keys for listings. Not a "use client" module, so server pages can seed the cache with the
 * same keys (SEO prefetch for signed-out visitors, wiki decisions/seo D1). Re-exported by hooks.ts.
 *
 * `all`, `boards` and `details` are prefixes for invalidation; the rest are full keys.
 * Board and detail answers depend on who is looking, so the viewer is part of their key.
 */
export const campaignKeys = {
  all: ["campaigns"] as const,
  boards: ["campaigns", "board"] as const,
  board: (f: Partial<CampaignFilters>, viewer: string) => ["campaigns", "board", f, viewer] as const,
  /** The landing's carousel: a short first page of the board, under the same prefix. */
  landing: (viewer: string) => ["campaigns", "board", "landing", viewer] as const,
  details: ["campaigns", "detail"] as const,
  /** `id` is whatever the URL carries (id or slug), so one listing can sit under two keys. */
  detail: (id: string, viewer: string) => ["campaigns", "detail", id, viewer] as const,
  /** A brand's public page with its open listings (pay depends on the viewer). */
  brandPage: (slug: string, viewer: string) => ["campaigns", "brand-page", slug, viewer] as const,
  mine: ["campaigns", "mine"] as const,
  own: (id: string) => ["campaigns", "own", id] as const,
};

/**
 * Cache key part for data that depends on who is looking (pay, "Applied", "Yours"): the user id,
 * so two accounts never share an entry.
 */
export function viewerKey(me: { id: string } | null | undefined) {
  return me?.id ?? "out";
}
