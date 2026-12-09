import "server-only";
import type { EmailSettingsInput, EmailSettingsKind, EmailSettingsView } from "@/schemas";
import { BRAND_SWITCHES, CREATOR_NOTIFICATION_DEFAULTS, CREATOR_SWITCHES } from "@/schemas";
import type { CreatorNotificationPrefs } from "@/schemas";
import { track } from "@/server/analytics";
import { missing } from "@/server/db/missing";
import { createAdminClient } from "@/server/db/supabase";
import { errors } from "@/server/http/errors";
import { toPrefs } from "./brand-notifications";

/**
 * The e-mail settings page opened from the link in every brand e-mail (spec "Brand e-mail preferences",
 * D10–D13) and every creator result e-mail (spec "Application results for creators", D10). No sign-in:
 * the random `email_token` in the person's prefs row (brand or creator) is the key, and it opens only
 * that person's e-mail settings. Nothing about the brand, its listings or applicants is read
 * here. Service role, because the visitor has no session.
 */

type Via = "link" | "one_click";

/** Whose token it is: a brand member's (brand e-mails) or a creator's (application results). */
type Found =
  | { audience: "brand"; profileId: string; row: Record<string, unknown> }
  | { audience: "creator"; profileId: string; row: Partial<CreatorNotificationPrefs> };

async function rowByToken(token: string): Promise<Found | null> {
  const admin = createAdminClient();
  const brand = await admin
    .from("brand_notification_prefs")
    .select("*")
    .eq("email_token", token)
    .maybeSingle();
  if (brand.error && !missing(brand.error)) throw brand.error;
  if (brand.data) return { audience: "brand", profileId: brand.data.profile_id, row: brand.data };
  const creator = await admin
    .from("creator_notification_prefs")
    .select("*")
    .eq("email_token", token)
    .maybeSingle();
  // Before the migrations there are no tokens: every link is unknown.
  if (creator.error && !missing(creator.error)) throw creator.error;
  if (creator.data) return { audience: "creator", profileId: creator.data.profile_id, row: creator.data };
  return null;
}

async function requireRow(token: string) {
  const row = await rowByToken(token);
  if (!row) throw errors.notFound("emailSettings");
  return row;
}

const table = (f: Found) =>
  f.audience === "brand" ? ("brand_notification_prefs" as const) : ("creator_notification_prefs" as const);

/** The creator's switches from their row; a column not there yet (before a migration) reads as on. */
function creatorPrefsOf(row: Partial<CreatorNotificationPrefs>): CreatorNotificationPrefs {
  const prefs = { ...CREATOR_NOTIFICATION_DEFAULTS };
  for (const k of CREATOR_SWITCHES) if (typeof row[k] === "boolean") prefs[k] = row[k];
  return prefs;
}

/** "aysel@example.com" → "a***@example.com": the reader sees whose settings these are, a finder little. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1) return "***";
  return `${email[0]}***${email.slice(at)}`;
}

function view(f: Found, email: string): EmailSettingsView {
  return f.audience === "brand"
    ? { audience: "brand", email, prefs: toPrefs(f.row) }
    : { audience: "creator", email, prefs: creatorPrefsOf(f.row) };
}

export async function getEmailSettings(token: string): Promise<EmailSettingsView> {
  const found = await requireRow(token);
  const { data } = await createAdminClient().auth.admin.getUserById(found.profileId);
  return view(found, data.user?.email ? maskEmail(data.user.email) : "***");
}

/** Only the fields this token's settings have. Nothing left: nothing to save. */
function own(f: Found, input: EmailSettingsInput) {
  const change: Record<string, unknown> = {};
  if (f.audience === "creator") {
    for (const k of CREATOR_SWITCHES) if (input[k] !== undefined) change[k] = input[k];
  } else {
    if (input.new_application_mode !== undefined) change.new_application_mode = input.new_application_mode;
    for (const k of BRAND_SWITCHES) if (input[k] !== undefined) change[k] = input[k];
  }
  return change;
}

async function save(f: Found, change: Record<string, unknown>, via: Via) {
  if (Object.keys(change).length === 0) return view(f, "").prefs;
  const { data, error } = await createAdminClient()
    .from(table(f))
    // Only the token's own columns (`own`), checked by the schema.
    .update(change as never)
    .eq("profile_id", f.profileId)
    .select("*")
    .single();
  if (error) throw error;
  await track(
    f.profileId,
    f.audience === "brand" ? "brand_email_prefs_changed" : "creator_email_prefs_changed",
    { via, ...change },
  );
  return view({ ...f, row: data } as Found, "").prefs;
}

/** Changes one or more settings, the same fields as the person's own Settings. */
export async function updateEmailSettings(token: string, input: EmailSettingsInput) {
  const found = await requireRow(token);
  return save(found, own(found, input), "link");
}

/** A new token (D11): the old link, and every e-mail that carries it, stop working. */
export async function rotateEmailToken(token: string): Promise<{ token: string }> {
  const found = await requireRow(token);
  const { data, error } = await createAdminClient()
    .from(table(found))
    .update({ email_token: crypto.randomUUID() })
    .eq("profile_id", found.profileId)
    .select("email_token")
    .single();
  if (error) throw error;
  return { token: data.email_token };
}

/** RFC 8058 one-click from the mail app: turns off this kind of e-mail only (D13). */
export async function unsubscribeByToken(token: string, kind: EmailSettingsKind) {
  const found = await requireRow(token);
  const change: EmailSettingsInput =
    kind === "new_application" ? { new_application_mode: "off" } : { [kind]: false };
  return save(found, own(found, change), "one_click");
}
