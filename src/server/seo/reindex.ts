import "server-only";
import { isSeoCategory } from "@/lib/seo";
import { createAdminClient } from "@/server/db/supabase";
import { bakuToday } from "@/server/services/campaigns";
import { inAllLocales, submitToIndexNow } from "./indexnow";

/**
 * Daily IndexNow catch-up (cron): listings that changed in the last 26 hours (approved in the
 * admin app, edited, closed) and those whose deadline passed yesterday (now noindex), with their
 * brand and category pages and the board. Brand actions in this app also submit right away.
 */
export async function reindexRecent(now = new Date()) {
  const since = new Date(now.getTime() - 26 * 3600_000).toISOString();
  const yesterday = new Date(now.getTime() - 24 * 3600_000).toLocaleDateString("en-CA", {
    timeZone: "Asia/Baku",
  });
  const db = createAdminClient();
  const fields = "slug, category, brand:brands(slug)";
  const [changed, ended] = await Promise.all([
    db.from("campaigns").select(fields).not("slug", "is", null).gte("updated_at", since),
    db
      .from("campaigns")
      .select(fields)
      .eq("status", "published")
      .gte("deadline", yesterday)
      .lt("deadline", bakuToday(now)),
  ]);
  if (changed.error) throw changed.error;
  if (ended.error) throw ended.error;

  const paths = new Set<string>();
  for (const c of [...changed.data, ...ended.data]) {
    paths.add(`/campaigns/${c.slug}`);
    if (c.brand?.slug) paths.add(`/brands/${c.brand.slug}`);
    if (c.category && isSeoCategory(c.category)) paths.add(`/campaigns/category/${c.category}`);
  }
  if (paths.size) paths.add("/campaigns");
  return submitToIndexNow(inAllLocales([...paths]));
}
