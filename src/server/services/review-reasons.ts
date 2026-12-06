import "server-only";
import { createAdminClient } from "@/server/db/supabase";

/**
 * Why the admin sent something back: the reason of the latest "reject" in `admin_actions`, by target id.
 * The table is admin-only (RLS), so this reads with the service role; callers pass only ids the user owns
 * and return nothing but the reason text (brand dashboard, wiki decisions/brand-dashboard).
 * Never breaks the caller: on an error the reasons are simply missing.
 */
export async function rejectReasons(target: "brand" | "campaign", ids: string[]) {
  const reasons = new Map<string, string>();
  if (ids.length === 0) return reasons;
  const { data, error } = await createAdminClient()
    .from("admin_actions")
    .select("target_id, reason")
    .eq("target_type", target)
    .eq("action", "reject")
    .in("target_id", ids)
    .not("reason", "is", null)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("reject reasons:", error.message);
    return reasons;
  }
  // Newest first: keep the first row per target.
  for (const row of data)
    if (row.reason && !reasons.has(row.target_id)) reasons.set(row.target_id, row.reason);
  return reasons;
}
