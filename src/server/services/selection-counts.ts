import "server-only";
import { missing } from "@/server/db/missing";
import { createAdminClient } from "@/server/db/supabase";

/**
 * How many applied to each listing and how many the brand accepted. Aggregates only, read with the
 * service role (a creator sees only their own applications); for declined creators (Müraciətlərim and
 * the decline e-mail). Missing listings and errors count as zero.
 */
export async function selectionCounts(
  campaignIds: string[],
): Promise<Map<string, { applied: number; chosen: number }>> {
  const counts = new Map<string, { applied: number; chosen: number }>();
  if (campaignIds.length === 0) return counts;
  const { data, error } = await createAdminClient()
    .from("applications")
    .select("campaign_id, result")
    .in("campaign_id", campaignIds);
  if (error) {
    if (!missing(error)) console.warn("[selection counts] failed", error.code);
    return counts;
  }
  for (const a of data) {
    const c = counts.get(a.campaign_id) ?? { applied: 0, chosen: 0 };
    c.applied += 1;
    if (a.result === "accepted") c.chosen += 1;
    counts.set(a.campaign_id, c);
  }
  return counts;
}
