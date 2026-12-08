import "server-only";
import type { BrandEmailKind, BrandNotificationPrefsInput, EmailSettingsView } from "@/schemas";
import { BRAND_SWITCHES } from "@/schemas";
import { track } from "@/server/analytics";
import { missing } from "@/server/db/missing";
import { createAdminClient } from "@/server/db/supabase";
import { errors } from "@/server/http/errors";
import { toPrefs } from "./brand-notifications";

/**
 * The e-mail settings page opened from the link in every brand e-mail (spec "Brand e-mail preferences",
 * D10–D13). No sign-in: the random token in `brand_notification_prefs.email_token` is the key, and it
 * opens only that person's e-mail settings. Nothing about the brand, its listings or applicants is read
 * here. Service role, because the visitor has no session.
 */

type Via = "link" | "one_click";

async function rowByToken(token: string) {
  const { data, error } = await createAdminClient()
    .from("brand_notification_prefs")
    .select("*")
    .eq("email_token", token)
    .maybeSingle();
  // Before the migration there are no tokens: every link is unknown.
  if (missing(error)) return null;
  if (error) throw error;
  return data;
}

async function requireRow(token: string) {
  const row = await rowByToken(token);
  if (!row) throw errors.notFound("emailSettings");
  return row;
}

/** "aysel@example.com" → "a***@example.com": the reader sees whose settings these are, a finder little. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1) return "***";
  return `${email[0]}***${email.slice(at)}`;
}

export async function getEmailSettings(token: string): Promise<EmailSettingsView> {
  const row = await requireRow(token);
  const { data } = await createAdminClient().auth.admin.getUserById(row.profile_id);
  return { email: data.user?.email ? maskEmail(data.user.email) : "***", prefs: toPrefs(row) };
}

async function save(token: string, change: BrandNotificationPrefsInput, via: Via) {
  const row = await requireRow(token);
  const { data, error } = await createAdminClient()
    .from("brand_notification_prefs")
    .update(change)
    .eq("profile_id", row.profile_id)
    .select("*")
    .single();
  if (error) throw error;
  await track(row.profile_id, "brand_email_prefs_changed", { via, ...change });
  return toPrefs(data);
}

/** Changes one or more settings, the same fields as the dashboard's Settings. */
export async function updateEmailSettings(token: string, input: BrandNotificationPrefsInput) {
  const change: BrandNotificationPrefsInput = {};
  if (input.new_application_mode !== undefined) change.new_application_mode = input.new_application_mode;
  for (const k of BRAND_SWITCHES) if (input[k] !== undefined) change[k] = input[k];
  return save(token, change, "link");
}

/** A new token (D11): the old link, and every e-mail that carries it, stop working. */
export async function rotateEmailToken(token: string): Promise<{ token: string }> {
  const row = await requireRow(token);
  const { data, error } = await createAdminClient()
    .from("brand_notification_prefs")
    .update({ email_token: crypto.randomUUID() })
    .eq("profile_id", row.profile_id)
    .select("email_token")
    .single();
  if (error) throw error;
  return { token: data.email_token };
}

/** RFC 8058 one-click from the mail app: turns off this kind of e-mail only (D13). */
export async function unsubscribeByToken(token: string, kind: BrandEmailKind) {
  const change: BrandNotificationPrefsInput =
    kind === "new_application" ? { new_application_mode: "off" } : { [kind]: false };
  return save(token, change, "one_click");
}
