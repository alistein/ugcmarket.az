import "server-only";
import { cacheLife } from "next/cache";
import { createPublicClient } from "@/server/db/supabase";
import { bakuToday } from "@/server/services/campaigns";

/**
 * What the sitemap lists from the database (wiki decisions/seo D6): open listings (published,
 * deadline ahead) and the brands that have them. Anonymous public read, cached for an hour.
 * Creators are never listed (D2).
 */
export async function sitemapData() {
  "use cache";
  cacheLife("hours");
  const { data, error } = await createPublicClient()
    .from("campaigns")
    .select("id, slug, updated_at, published_at, brand:brands(slug, updated_at)")
    .eq("status", "published")
    .gte("deadline", bakuToday())
    .order("published_at", { ascending: false })
    .limit(5000);
  if (error) throw error;

  const brands = new Map<string, string>();
  for (const c of data) {
    const b = c.brand;
    if (!b?.slug) continue;
    // A brand page changes when one of its listings does.
    const last = [brands.get(b.slug), b.updated_at, c.updated_at].filter(Boolean).sort().at(-1)!;
    brands.set(b.slug, last);
  }
  return {
    listings: data.map((c) => ({ path: `/campaigns/${c.slug ?? c.id}`, updated: c.updated_at })),
    brands: [...brands].map(([slug, updated]) => ({ path: `/brands/${slug}`, updated })),
  };
}
