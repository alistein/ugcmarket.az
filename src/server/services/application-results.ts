import "server-only";
import { after } from "next/server";
import type {
  ApplicationResult,
  BrandApplicationStatus,
  CreatorNotificationPrefs,
  CreatorNotificationPrefsInput,
  ResultReason,
} from "@/schemas";
import { CREATOR_NOTIFICATION_DEFAULTS, CREATOR_SWITCHES } from "@/schemas";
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

/** Told to the creator, taken back (null), or unknown: before the migration there is nowhere to write it. */
export type SavedResult = ApplicationResult | null | undefined;

/**
 * Tells the creator the brand's decision: writes the creator-visible result, puts it in the chat, and e-mails
 * them after the response is sent. It goes by what the creator was told, not by the team's status, so it can be
 * repeated: a result they already have is left alone, with no second e-mail or note in the chat. Only for an
 * approved brand (D8): the caller checks.
 */
export async function tellResult(c: {
  applicationId: string;
  result: ApplicationResult;
  reason?: ResultReason | null;
  note?: string | null;
  /** Null: the platform did it (the listing ended with no answer). */
  by: string | null;
  /**
   * A listing closed: only for creators with no result yet, so a decision made meanwhile stays, and the chat
   * gets it only when it is there already.
   */
  closing?: boolean;
  /** False: only save it, the caller sends the e-mails. */
  mail?: boolean;
}): Promise<{ result: SavedResult; told: boolean }> {
  const { applicationId, result, by, note, closing = false, mail = true } = c;
  const declined = result === "declined";
  const update = createAdminClient()
    .from("applications")
    .update({
      result,
      result_reason: declined ? (c.reason ?? null) : null,
      result_note: declined ? note?.trim() || null : null,
      result_at: new Date().toISOString(),
    })
    .eq("id", applicationId);
  const { data, error } = await (
    closing ? update.is("result", null) : update.or(`result.is.null,result.neq.${result}`)
  ).select("id");
  // Before the migration the columns are not there: the status still changes, nobody is told.
  if (missing(error)) return { result: undefined, told: false };
  if (error) throw error;
  if (data.length === 0) return { result, told: false };

  // Before the answer: the brand's screen opens the chat right after accepting. Never throws.
  await postChatResult({ applicationId, result, by, note, start: !closing });
  if (mail) after(() => emailResult(applicationId, result, by));
  return { result, told: true };
}

/**
 * Back to a private status: the creator sees no result any more. Nothing is e-mailed or written in the chat
 * for it (D5). Also for a brand that is not approved: the creator must not keep an answer the team took back.
 */
export async function clearResult(applicationId: string): Promise<SavedResult> {
  const { error } = await createAdminClient()
    .from("applications")
    .update({ result: null, result_reason: null, result_note: null, result_at: null })
    .eq("id", applicationId)
    .not("result", "is", null);
  if (missing(error)) return undefined;
  if (error) throw error;
  return null;
}

type Db = Awaited<ReturnType<typeof createUserClient>> | ReturnType<typeof createAdminClient>;
type Untold = { id: string; status: BrandApplicationStatus | null };

/**
 * The listing's applications whose creator has no result yet, with the team's status (null: no review).
 * Read by id in pages until one comes back empty: an answer holds at most 1000 rows.
 */
async function readUntold(db: Db, campaignId: string) {
  const rows: Untold[] = [];
  let results = true;
  for (let last: string | null = null; ;) {
    let query = db
      .from("applications")
      .select("id, review:application_reviews(status)")
      .eq("campaign_id", campaignId)
      .order("id")
      .limit(1000);
    if (results) query = query.is("result", null);
    if (last) query = query.gt("id", last);
    const { data, error } = await query;
    if (missing(error)) {
      // Before the inbox migration there is no team status to write: nothing to decline.
      if (!results) return [];
      // Before the results migration only the team's status tells who is undecided.
      results = false;
      continue;
    }
    if (error) throw error;
    if (data.length === 0) break;
    for (const a of data) {
      const r = Array.isArray(a.review) ? a.review[0] : a.review;
      rows.push({ id: a.id, status: (r?.status ?? null) as BrandApplicationStatus | null });
    }
    last = data[data.length - 1]!.id;
  }
  return results ? rows : rows.filter((a) => a.status !== "declined");
}

/** Everyone still without an answer: they are declined when the listing closes or ends. */
const readUnchosen = async (db: Db, campaignId: string) =>
  (await readUntold(db, campaignId)).filter((a) => a.status !== "accepted");

/** How many creators of a listing wait for an answer. Service role: for the deadline e-mails. */
export const countUnchosen = async (campaignId: string) =>
  (await readUnchosen(createAdminClient(), campaignId)).length;

const chunks = <T>(list: T[], size: number) =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

/**
 * Closing a listing ends it for everyone the brand did not choose: every application that is not accepted
 * and whose creator was never told becomes declined with the reason "filled" ("expired" once the deadline has
 * passed), and each creator gets the result e-mail. Not marked as seen: nobody opened them.
 *
 * Safe to repeat: it starts from the creators without a result, so a second call finishes what a failed one
 * left, also for people the team declined but nobody told. Only for an approved brand: the caller checks.
 * Returns how many creators were told.
 */
export async function declineUnchosen(
  user: SessionUser,
  campaignId: string,
  reason: "filled" | "expired" = "filled",
): Promise<number> {
  const told = await declineRest(await createUserClient(), campaignId, { reason, by: user.id });
  if (told) await track(user.id, "applications_declined_on_close", { campaign_id: campaignId, count: told });
  return told;
}

/** The same for a listing that ended by itself: nobody's action, so the service role and no name on it. */
export const declineExpired = (campaignId: string) =>
  declineRest(createAdminClient(), campaignId, { reason: "expired", by: null, mail: false });

async function declineRest(
  supabase: Db,
  campaignId: string,
  { reason, by, mail }: { reason: "filled" | "expired"; by: string | null; mail?: boolean },
): Promise<number> {
  const untold = await readUnchosen(supabase, campaignId);
  if (untold.length === 0) return 0;

  // The team's status first. A colleague may be accepting someone right now: a row that appeared meanwhile is
  // not overwritten, an accepted one is not touched, and only those really declined are told.
  const declined = untold.filter((a) => a.status === "declined").map((a) => a.id);
  const undecided = untold.filter((a) => a.status !== "declined");
  // Ids go in the URL: a few at a time.
  for (const part of chunks(undecided, 150)) {
    const added = part.filter((a) => a.status === null);
    if (added.length) {
      const { data, error } = await supabase
        .from("application_reviews")
        .upsert(
          added.map((a) => ({ application_id: a.id, status: "declined", status_by: by })),
          { onConflict: "application_id", ignoreDuplicates: true },
        )
        .select("application_id");
      if (error) throw error;
      declined.push(...data.map((r) => r.application_id));
    }
    const { data, error } = await supabase
      .from("application_reviews")
      .update({ status: "declined", status_by: by })
      .in(
        "application_id",
        part.map((a) => a.id),
      )
      .in("status", ["new", "shortlisted", "contacted"])
      .select("application_id");
    if (error) throw error;
    declined.push(...data.map((r) => r.application_id));
  }

  // One that fails does not hold back the others; the error is thrown at the end, so the brand tries again.
  let told = 0;
  const failed: unknown[] = [];
  for (const part of chunks(declined, 10)) {
    const done = await Promise.allSettled(
      part.map((applicationId) =>
        tellResult({ applicationId, result: "declined", reason, by, closing: true, mail }),
      ),
    );
    for (const d of done) {
      if (d.status === "rejected") failed.push(d.reason);
      else if (d.value.told) told++;
    }
  }
  if (failed.length) throw failed[0];
  return told;
}

/**
 * The result e-mail, at most once per application and result (D5), by the creator's own setting (D10).
 * Never throws: the status is saved already. Whether it went out.
 */
export async function emailResult(
  applicationId: string,
  result: ApplicationResult,
  by?: string | null,
): Promise<boolean> {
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
    if (!app || app.result !== result) return false;
    const brand = app.campaign.brand;
    if (brand.review_status !== "approved") return false;
    const profileId = app.creator.profile_id;

    const prefs = await creatorPrefs(profileId);
    if (!prefs.application_results) return false;

    const [{ data: profile }, { data: auth }] = await Promise.all([
      admin.from("profiles").select("locale, status").eq("id", profileId).maybeSingle(),
      admin.auth.admin.getUserById(profileId),
    ]);
    const email = auth.user?.email;
    if (!email || profile?.status !== "active") return false;

    // The claim is the "once": a second accept, a retry or a double click finds it taken.
    const claim = await admin.from("application_result_emails").insert({ application_id: app.id, result });
    if (claim.error) {
      if (claim.error.code !== "23505" && !missing(claim.error))
        console.warn("[result email] claim failed", claim.error.code);
      return false;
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
      reason: app.result_reason as ResultReason | null,
      note: app.result_note,
      creatorName: app.creator.display_name,
      applied: counts?.applied,
      chosen: counts?.chosen,
      token: prefs.token,
    });
    const sent = await sendSystemEmail({
      template:
        result === "accepted"
          ? "creator-application-selected"
          : app.result_reason === "expired"
            ? "creator-application-expired"
            : "creator-application-declined",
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
    return sent;
  } catch (e) {
    console.warn("[result email] failed", e instanceof Error ? e.message : "unknown");
    return false;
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
