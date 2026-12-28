import "server-only";
import { track } from "@/server/analytics";
import type { SessionUser } from "@/server/auth";
import { missing } from "@/server/db/missing";
import { createAdminClient, createUserClient } from "@/server/db/supabase";
import { denied } from "@/server/http/denied";
import { errors } from "@/server/http/errors";
import { findMembership } from "./brands";
import { leaveBrandBeforeDelete } from "./brand-team";
import { ownName } from "./people";

export async function getMe(user: SessionUser) {
  await trackSignupOnce(user);
  const supabase = await createUserClient();
  const [{ data: creator }, membership] = await Promise.all([
    supabase.from("creators").select("id, handle, review_status").eq("profile_id", user.id).maybeSingle(),
    findMembership(user),
  ]);
  // The brand the user works in (their own or one they were invited to), with their role in it.
  const { data: found } = membership
    ? await supabase
        .from("brands")
        .select("id, slug, name, review_status")
        .eq("id", membership.brand_id)
        .maybeSingle()
    : { data: null };
  const brand = found && membership ? { ...found, role: membership.role } : null;
  return { ...user, full_name: await ownName(user.id), creator, brand };
}

/**
 * Onboarding: role can be chosen once (brand or creator); an empty account may switch it (changeRole). Admins are set manually in the DB.
 * The DB enforces "once" too (set_my_role) — users can't update profiles.role directly.
 */
export async function setRole(user: SessionUser, role: "brand" | "creator") {
  // Idempotent: a repeated request for the same role (double submit, retry, second tab) succeeds.
  if (user.role === role) return;
  if (user.role) throw errors.conflict("role_already_set");
  const supabase = await createUserClient();
  const { error } = await supabase.rpc("set_my_role", { new_role: role });
  if (error?.message === "role_already_set") {
    // Lost a race with a parallel request: fine if that one picked the same role.
    const { data } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (data?.role === role) return;
    throw errors.conflict("role_already_set");
  }
  // PGRST202 = function not found → migration 20261112000000_auth_guards.sql not applied.
  if (error?.code === "PGRST202") {
    throw new Error("set_my_role() is missing in the database. Run `pnpm db:push && pnpm db:types:remote`.");
  }
  if (error) throw error;
  await track(user.id, "role_selected", { role }, { set: { role } });
}

/**
 * Setup screens: the wrong role was picked. Possible only while the account is empty (no creator
 * profile, no brand, no team); change_my_role() checks that and switches in one transaction.
 */
export async function changeRole(user: SessionUser, role: "brand" | "creator") {
  if (user.role === role) return;
  const supabase = await createUserClient();
  const { error } = await supabase.rpc("change_my_role", { new_role: role });
  if (error?.message === "role_in_use") throw errors.conflict("role_in_use");
  if (error?.code === "42501") throw denied("me.change_role", error);
  // The migration (20261230130000_account_role_and_invites.sql) is not applied yet.
  if (missing(error)) throw errors.notImplemented();
  if (error) throw error;
  await track(user.id, "role_selected", { role, changed_from: user.role }, { set: { role } });
}

/**
 * `signup_completed`, once per account. Sign-up happens in the browser (Supabase), so it's sent
 * the first time the new account reaches the API (GET /api/me after any sign-in, role not set yet).
 * The atomic claim on `profiles.signup_tracked_at` keeps it to one event across tabs and refetches.
 */
async function trackSignupOnce(user: SessionUser) {
  if (user.role) return;
  const { data, error } = await createAdminClient()
    .from("profiles")
    .update({ signup_tracked_at: new Date().toISOString() })
    .eq("id", user.id)
    .is("signup_tracked_at", null)
    .select("created_at, locale")
    .maybeSingle();
  // Analytics must never break /api/me (e.g. the migration isn't applied yet).
  if (error) return console.error("signup tracking:", error.message);
  if (!data) return;
  await track(
    user.id,
    "signup_completed",
    { locale: data.locale },
    { set: { email: user.email, locale: data.locale, signed_up_at: data.created_at } },
  );
}

/**
 * Deletes the signed-in account (App Store guideline 5.1.1(v)). Deleting the auth user cascades to
 * profiles → creators/brands → their listings, applications, contacts and stats. Files in the
 * user's Storage folders go first, since Storage has no cascade. Admin accounts are refused.
 */
export async function deleteAccount(user: SessionUser) {
  if (user.role === "admin") throw errors.forbidden();
  // With coworkers the brand outlives the account (D6): hand it over first and keep its logo.
  const brandGoesToo = user.role === "brand" ? await leaveBrandBeforeDelete(user) : true;
  const admin = createAdminClient();
  for (const bucket of ["avatars", "logos", "post-screenshots"]) {
    if (bucket === "logos" && !brandGoesToo) continue;
    const { data: files } = await admin.storage.from(bucket).list(user.id, { limit: 1000 });
    if (files?.length) await admin.storage.from(bucket).remove(files.map((f) => `${user.id}/${f.name}`));
  }
  await track(user.id, "account_deleted", { role: user.role });
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) throw error;
}
