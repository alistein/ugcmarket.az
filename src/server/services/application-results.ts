import "server-only";
import { after } from "next/server";
import type {
  ApplicationResult,
  BrandApplicationStatus,
  CreatorNotificationPrefs,
  CreatorNotificationPrefsInput,
  DeclineReason,
} from "@/schemas";
import { CREATOR_NOTIFICATION_DEFAULTS, CREATOR_SWITCHES, isApplicationResult } from "@/schemas";
import type { CreatorSwitch } from "@/schemas";
import { track } from "@/server/analytics";
import type { SessionUser } from "@/server/auth";
import { missing } from "@/server/db/missing";
import { createAdminClient, createUserClient } from "@/server/db/supabase";
import { buildApplicationResult } from "@/server/emails/application-result";
import { sendSystemEmail } from "@/server/emails/log";
import { toEmailLang } from "@/server/emails/shell";
import { hasOpenChat, postChatResult } from "./chats";
import { selectionCounts } from "./selection-counts";

/**
 * What the creator is told about their application (spec "Application results for creators", D1–D10).
 * Accepted and declined are results: they are written to `applications.result*` (the creator reads them
 * in Müraciətlərim) and e-mailed once per application per result. The team's other statuses and its
 * note stay private. Service role: the result columns are guarded against everyone else.
 */

export type ResultChange = {
  applicationId: string;
  from: BrandApplicationStatus;
  to: BrandApplicationStatus;
  reason?: DeclineReason | null;
  note?: string | null;
  /** Only approved brands send results (D8). */
  brandApproved: boolean;
  by: string;
  /** False: the chat gets the result only when it is there already (a listing closed). Default: started. */
  startChat?: boolean;
};

/**
 * Writes or clears the creator-visible result after a status change, puts it in the chat, and e-mails the
 * creator after the response is sent. Moving back to a private status clears the result; nothing is e-mailed or written
 * in the chat for it (D5).
 */
export async function applyResultChange(c: ResultChange): Promise<void> {
  if (c.from === c.to || !c.brandApproved) return;
  const toResult = isApplicationResult(c.to);
  if (!toResult && !isApplicationResult(c.from)) return;

  const values = toResult
    ? {
        result: c.to,
        result_reason: c.to === "declined" ? (c.reason ?? null) : null,
        result_note: c.to === "declined" ? c.note?.trim() || null : null,
        result_at: new Date().toISOString(),
      }
    : { result: null, result_reason: null, result_note: null, result_at: null };
  const { error } = await createAdminClient().from("applications").update(values).eq("id", c.applicationId);
  // Before the migration the columns are not there: the status still changes, nobody is told.
  if (missing(error)) return;
  if (error) throw error;

  if (toResult) {
    const result = c.to as ApplicationResult;
    // Before the answer: the brand's screen opens the chat right after accepting. Never throws.
    await postChatResult({
      applicationId: c.applicationId,
      result,
      by: c.by,
      note: c.note,
      start: c.startChat ?? true,
    });
    after(() => emailResult(c.applicationId, result, c.by));
  }
}

/**
 * Closing a listing ends it for everyone the brand did not choose: every application that is not
 * accepted (or already declined) becomes declined with the reason "filled", and each creator gets the
 * usual result e-mail. Not marked as seen: nobody opened them. Returns how many were declined.
 */
export async function declineUnchosen(
  user: SessionUser,
  campaignId: string,
  brandApproved: boolean,
): Promise<number> {
  const supabase = await createUserClient();
  const { data, error } = await supabase
    .from("applications")
    .select("id, review:application_reviews(status)")
    .eq("campaign_id", campaignId);
  // Before the inbox migration there is no team status to write: nothing to decline.
  if (missing(error)) return 0;
  if (error) throw error;

  const open = data
    .map((a) => {
      const r = Array.isArray(a.review) ? a.review[0] : a.review;
      return { id: a.id, from: (r?.status ?? "new") as BrandApplicationStatus };
    })
    .filter((a) => a.from !== "accepted" && a.from !== "declined");
  if (open.length === 0) return 0;

  const { error: saveError } = await supabase.from("application_reviews").upsert(
    open.map((a) => ({ application_id: a.id, status: "declined", status_by: user.id })),
    { onConflict: "application_id" },
  );
  if (saveError) throw saveError;

  // A few at a time: a listing can have hundreds of applications.
  for (let i = 0; i < open.length; i += 10)
    await Promise.all(
      open.slice(i, i + 10).map((a) =>
        applyResultChange({
          applicationId: a.id,
          from: a.from,
          to: "declined",
          reason: "filled",
          brandApproved,
          by: user.id,
          startChat: false,
        }),
      ),
    );
  await track(user.id, "applications_declined_on_close", { campaign_id: campaignId, count: open.length });
  return open.length;
}

/**
 * The result e-mail, at most once per application and result (D5), by the creator's own setting (D10).
 * Never throws: the status is saved already.
 */
export async function emailResult(applicationId: string, result: ApplicationResult, by?: string) {
  try {
    const admin = createAdminClient();
    const { data: app, error } = await admin
      .from("applications")
      .select(
        "id, campaign_id, result, result_reason, result_note, creator:creators!inner(profile_id, display_name), campaign:campaigns!inner(title, brand:brands!inner(name, logo_url, review_status, brand_contacts(instagram)))",
      )
      .eq("id", applicationId)
      .maybeSingle();
    if (error) throw error;
    // The status moved on before this ran: say nothing.
    if (!app || app.result !== result) return;
    const brand = app.campaign.brand;
    if (brand.review_status !== "approved") return;
    const profileId = app.creator.profile_id;

    const prefs = await creatorPrefs(profileId);
    if (!prefs.application_results) return;

    const [{ data: profile }, { data: auth }] = await Promise.all([
      admin.from("profiles").select("locale, status").eq("id", profileId).maybeSingle(),
      admin.auth.admin.getUserById(profileId),
    ]);
    const email = auth.user?.email;
    if (!email || profile?.status !== "active") return;

    // The claim is the "once": a second accept, a retry or a double click finds it taken.
    const claim = await admin.from("application_result_emails").insert({ application_id: app.id, result });
    if (claim.error) {
      if (claim.error.code !== "23505" && !missing(claim.error))
        console.warn("[result email] claim failed", claim.error.code);
      return;
    }

    const contacts = brand.brand_contacts;
    const contact = Array.isArray(contacts) ? contacts[0] : contacts;
    const instagram = contact?.instagram ?? null;
    const lang = toEmailLang(profile.locale);
    const counts = (await selectionCounts([app.campaign_id])).get(app.campaign_id);
    const chat = result === "accepted" && (await hasOpenChat(app.id));
    const mail = buildApplicationResult({
      result,
      lang,
      brand: { name: brand.name, logo_url: brand.logo_url, instagram },
      title: app.campaign.title,
      applicationId: app.id,
      chat,
      reason: app.result_reason as DeclineReason | null,
      note: app.result_note,
      creatorName: app.creator.display_name,
      applied: counts?.applied,
      chosen: counts?.chosen,
      token: prefs.token,
    });
    const sent = await sendSystemEmail({
      template: result === "accepted" ? "creator-application-selected" : "creator-application-declined",
      to: email,
      profileId,
      lang,
      mail,
      // Both come from the UGCMarket team (founders, 2026-12-21): the default sender.
      devLink: mail.url,
    });
    // Not sent: free the claim, so the brand's next try can send it.
    if (!sent)
      await admin
        .from("application_result_emails")
        .delete()
        .eq("application_id", app.id)
        .eq("result", result);
    else if (by) await track(by, "application_result_emailed", { application_id: app.id, result });
  } catch (e) {
    console.warn("[result email] failed", e instanceof Error ? e.message : "unknown");
  }
}

/**
 * The creator's switches and settings-link token. Makes the row (and so the token) on first use.
 * Before the migrations: everything on, no token.
 */
export async function creatorPrefs(
  profileId: string,
): Promise<CreatorNotificationPrefs & { token: string | null }> {
  const admin = createAdminClient();
  const created = await admin
    .from("creator_notification_prefs")
    .upsert({ profile_id: profileId }, { onConflict: "profile_id", ignoreDuplicates: true });
  if (missing(created.error)) return { ...CREATOR_NOTIFICATION_DEFAULTS, token: null };
  if (created.error) console.warn("[creator prefs] row failed", created.error.code);
  const { data } = await admin
    .from("creator_notification_prefs")
    .select("*")
    .eq("profile_id", profileId)
    .maybeSingle();
  return { ...pickSwitches(data), token: data?.email_token ?? null };
}

/**
 * The switches from a prefs row; a column not there yet reads as on. `chat_messages` is left out when a row
 * was read without it, so the settings do not show a switch that cannot be saved.
 */
export function pickSwitches(row: Partial<Record<CreatorSwitch, unknown>> | null): CreatorNotificationPrefs {
  const prefs = { ...CREATOR_NOTIFICATION_DEFAULTS };
  if (row && !("chat_messages" in row)) delete prefs.chat_messages;
  for (const k of CREATOR_SWITCHES) if (typeof row?.[k] === "boolean") prefs[k] = row[k] as boolean;
  return prefs;
}

// ── The creator's own settings (D10; "Creator interest notifications" D14) ──

/**
 * What the signed-in creator may read of their own row. Never `*`: `email_token` is not granted to
 * `authenticated`, and one column without the grant fails the whole request (42501).
 */
const OWN_COLUMNS = "application_results, brand_interest, weekly_digest, chat_messages";
/** Before the chat migration (20261229100000): no "Mesajlar". */
const OWN_COLUMNS_BEFORE_CHAT = "application_results, brand_interest, weekly_digest";

/** The signed-in creator's e-mail switches. No row yet: the defaults. */
export async function getCreatorNotificationPrefs(user: SessionUser): Promise<CreatorNotificationPrefs> {
  const supabase = await createUserClient();
  const read = (columns: string) =>
    supabase.from("creator_notification_prefs").select(columns).eq("profile_id", user.id).maybeSingle();
  let { data, error } = await read(OWN_COLUMNS);
  const chat = !missing(error);
  if (!chat) ({ data, error } = await read(OWN_COLUMNS_BEFORE_CHAT));
  if (error && !missing(error)) throw error;
  // Read without the chat's column: an empty row says so (no row at all would read as "on").
  return pickSwitches((data as Partial<Record<CreatorSwitch, unknown>> | null) ?? (chat ? null : {}));
}

export async function updateCreatorNotificationPrefs(
  user: SessionUser,
  input: CreatorNotificationPrefsInput,
): Promise<CreatorNotificationPrefs> {
  const supabase = await createUserClient();
  const change: Partial<CreatorNotificationPrefs> = {};
  for (const k of CREATOR_SWITCHES) if (input[k] !== undefined) change[k] = input[k];
  // Update, then insert: an upsert would also write profile_id, which members may not update.
  const save = async (columns: string) => {
    const update = () =>
      supabase
        .from("creator_notification_prefs")
        .update(change)
        .eq("profile_id", user.id)
        .select(columns)
        .maybeSingle();
    const updated = await update();
    if (updated.error || updated.data) return updated;
    const inserted = await supabase
      .from("creator_notification_prefs")
      .insert({ profile_id: user.id, ...change })
      .select(columns)
      .single();
    return inserted.error?.code === "23505" ? update() : inserted;
  };
  let saved = await save(OWN_COLUMNS);
  if (missing(saved.error)) {
    // Before the chat migration: everything but its switch is saved as before.
    delete change.chat_messages;
    if (Object.keys(change).length === 0) return getCreatorNotificationPrefs(user);
    saved = await save(OWN_COLUMNS_BEFORE_CHAT);
  }
  // Before the migration nothing can be saved: the answer is what it would be.
  if (missing(saved.error)) return { ...pickSwitches({}), ...change };
  if (saved.error) throw saved.error;
  await track(user.id, "creator_email_prefs_changed", { via: "settings", ...change });
  return { ...pickSwitches(saved.data as Partial<Record<CreatorSwitch, unknown>> | null), ...change };
}
