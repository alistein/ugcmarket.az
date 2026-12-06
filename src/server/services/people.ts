import "server-only";
import type { MePatch } from "@/schemas";
import type { SessionUser } from "@/server/auth";
import { missing } from "@/server/db/missing";
import { createAdminClient, createUserClient } from "@/server/db/supabase";

/**
 * People, apart from the brand they work in (wiki decisions/brand-dashboard, "People and the brand").
 * A person has their own name on `profiles.full_name`; the brand has its own on `brands.name`.
 */

/** Language and/or the person's own name. */
export async function updateMe(user: SessionUser, patch: MePatch) {
  const supabase = await createUserClient();
  const { error } = await supabase.from("profiles").update(patch).eq("id", user.id);
  if (error) throw error;
}

/** Saves a name given while creating a brand or joining one. A failure must not undo that step. */
export async function saveOwnName(user: SessionUser, full_name: string | undefined) {
  if (!full_name) return;
  await updateMe(user, { full_name }).catch((e: { message?: string }) =>
    console.error("profile name:", e.message),
  );
}

/** The person's own name, or null (not set yet, or the column is not in the database yet). */
export async function ownName(id: string) {
  const supabase = await createUserClient();
  const { data, error } = await supabase.from("profiles").select("full_name").eq("id", id).maybeSingle();
  if (error) {
    if (!missing(error)) console.error("profile name:", error.message);
    return null;
  }
  return data?.full_name ?? null;
}

/**
 * Names of a brand's own members, for the team list. Profiles are readable only by their owner, so the
 * service role reads them; callers pass only ids from their own brand's `brand_members`.
 */
export async function memberNames(ids: string[]) {
  const names = new Map<string, string | null>();
  if (!ids.length) return names;
  const { data, error } = await createAdminClient().from("profiles").select("id, full_name").in("id", ids);
  if (error) {
    if (!missing(error)) console.error("member names:", error.message);
    return names;
  }
  for (const p of data) names.set(p.id, p.full_name);
  return names;
}
