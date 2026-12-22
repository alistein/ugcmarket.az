import "server-only";
import type {
  BrandEmailKind,
  BrandFeedKind,
  BrandFeedReadInput,
  BrandNotification,
  BrandNotificationPrefs,
  BrandNotificationPrefsInput,
  BrandSwitch,
  CappedNotification,
  NewApplicationMode,
} from "@/schemas";
import {
  BRAND_NOTIFICATION_DEFAULTS as DEFAULTS,
  BRAND_SWITCHES,
  NEW_APPLICATION_CAP,
  NEW_APPLICATION_MODES,
} from "@/schemas";
import { track } from "@/server/analytics";
import type { SessionUser } from "@/server/auth";
import { missing } from "@/server/db/missing";
import { createAdminClient, createUserClient } from "@/server/db/supabase";
import {
  buildBrandSummary,
  deliverBrandEmail,
  type SummaryListing,
  sendBrandNotification,
} from "@/server/emails/brand-notify";
import { type EmailLang, toEmailLang } from "@/server/emails/shell";
import type { Json } from "@/types/database";
import { findMembership } from "./brands";
import { bakuToday } from "./campaigns";

/**
 * Notifications for a brand's team (wiki decisions/brand-dashboard, "Notifications"; spec "Brand e-mail
 * preferences", D1–D14).
 *
 * Two channels:
 * - In-app, the dashboard's "Bildirişlər": one `brand_notifications` row per member, with its own read
 *   state. Every event lands here, review results too (written by DB triggers on the admin's change).
 * - E-mail, by each person's own settings (`brand_notification_prefs`; no row = the defaults).
 *   New applications: every one, the first 5 or 10 of the Baku day (`brand_email_take`, per person), or
 *   none; plus a daily summary at 19:00 Baku. Video and deadline e-mails stay at one per listing per day
 *   (`brand_notification_log`). Every e-mail links to the person's settings page (token, no sign-in).
 *
 * Until the migrations are applied, settings read as the defaults (or the old switches), the feed is
 * empty and new-application e-mails fall back to one per listing per day.
 */

const DAY = 86_400_000;
/** A listing's team is told this many days before its deadline. */
const DEADLINE_DAYS = 3;
/** The feed shows this many latest notifications. */
const FEED_SIZE = 50;
/** The daily summary goes out at 19:00 Baku = 15:00 UTC (Baku has no daylight saving). */
const SUMMARY_HOUR_UTC = 15;

// ── Preferences ────────────────────────────────────────────────────────────

const COLUMNS =
  "new_application_mode, daily_summary, post_submitted, deadline_soon, team_joined, chat_messages";
/** Before the chat migration (20261229100000): no "Mesajlar". */
const COLUMNS_BEFORE_CHAT = "new_application_mode, daily_summary, post_submitted, deadline_soon, team_joined";
/** Before 20261215100000: one switch for new applications, no summary. */
const LEGACY_COLUMNS = "new_application, post_submitted, deadline_soon, team_joined";

/**
 * A saved row (any version of it) as settings. A column that is not there yet reads as its default; the
 * old `new_application = false` reads as "off". `chat_messages` is left out when a row was read without it.
 */
export function toPrefs(row: Record<string, unknown> | null | undefined): BrandNotificationPrefs {
  const r = row ?? {};
  const mode = NEW_APPLICATION_MODES.includes(r.new_application_mode as NewApplicationMode)
    ? (r.new_application_mode as NewApplicationMode)
    : r.new_application === false
      ? "off"
      : DEFAULTS.new_application_mode;
  const on = (k: BrandSwitch) => (typeof r[k] === "boolean" ? (r[k] as boolean) : DEFAULTS[k]);
  const switches = BRAND_SWITCHES.filter((k) => k !== "chat_messages" || !row || k in row);
  return {
    new_application_mode: mode,
    ...(Object.fromEntries(switches.map((k) => [k, on(k)])) as Record<BrandSwitch, boolean>),
  };
}

/** What a settings write may hold, old columns included. */
type PrefsValues = Partial<BrandNotificationPrefs> & { new_application?: boolean };

/** The change as the old columns understand it (before the migration). */
const toLegacy = (change: BrandNotificationPrefsInput) => {
  const { new_application_mode, post_submitted, deadline_soon, team_joined } = change;
  const values: PrefsValues = { post_submitted, deadline_soon, team_joined };
  if (new_application_mode !== undefined) values.new_application = new_application_mode !== "off";
  // The summary has no old column: it is dropped.
  return Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined)) as PrefsValues;
};

export async function getNotificationPrefs(user: SessionUser): Promise<BrandNotificationPrefs> {
  const supabase = await createUserClient();
  const read = (columns: string) =>
    supabase.from("brand_notification_prefs").select(columns).eq("profile_id", user.id).maybeSingle();
  let { data, error } = await read(COLUMNS);
  const chat = !missing(error);
  if (!chat) ({ data, error } = await read(COLUMNS_BEFORE_CHAT));
  if (missing(error)) ({ data, error } = await read(LEGACY_COLUMNS));
  if (error && !missing(error)) throw error;
  // Read without the chat's column: an empty row says so (no row at all would read as "on").
  return toPrefs((data as Record<string, unknown> | null) ?? (chat ? null : {}));
}

/** Changes one or more settings of the signed-in person and returns all of them. */
export async function updateNotificationPrefs(
  user: SessionUser,
  input: BrandNotificationPrefsInput,
): Promise<BrandNotificationPrefs> {
  const supabase = await createUserClient();
  const change: BrandNotificationPrefsInput = {};
  if (input.new_application_mode !== undefined) change.new_application_mode = input.new_application_mode;
  for (const k of BRAND_SWITCHES) if (input[k] !== undefined) change[k] = input[k];

  const save = async (values: PrefsValues, columns: string) => {
    const update = () =>
      supabase
        .from("brand_notification_prefs")
        .update(values)
        .eq("profile_id", user.id)
        .select(columns)
        .maybeSingle();
    const updated = await update();
    if (updated.error || updated.data) return updated;
    // First change: the row does not exist yet.
    const inserted = await supabase
      .from("brand_notification_prefs")
      .insert({ profile_id: user.id, ...values })
      .select(columns)
      .single();
    // Two first changes at once: the other one created the row.
    if (inserted.error?.code === "23505") return update();
    return inserted;
  };

  let saved = await save(change, COLUMNS);
  if (missing(saved.error)) {
    // Before the chat migration: everything but its switch is saved as before.
    delete change.chat_messages;
    if (Object.keys(change).length === 0) return getNotificationPrefs(user);
    saved = await save(change, COLUMNS_BEFORE_CHAT);
  }
  if (missing(saved.error)) {
    const legacy = toLegacy(change);
    // Nothing the old columns can hold: nothing is saved, the answer is what it would be.
    if (Object.keys(legacy).length === 0) return { ...toPrefs({}), ...change };
    saved = await save(legacy, LEGACY_COLUMNS);
    if (missing(saved.error)) return { ...toPrefs({}), ...change };
  }
  if (saved.error) throw saved.error;
  await track(user.id, "brand_email_prefs_changed", { via: "dashboard", ...change });
  return { ...toPrefs(saved.data as Record<string, unknown> | null), ...change };
}

// ── In-app feed ────────────────────────────────────────────────────────────

export type FeedItem = {
  id: string;
  kind: BrandFeedKind;
  campaign_id: string | null;
  application_id: string | null;
  /** Display snapshot: `title` (listing), `name` (creator or member). Never contacts. */
  data: { title?: string; name?: string };
  created_at: string;
  read_at: string | null;
};

/** The signed-in member's latest notifications in their brand, and how many are unread. */
export async function getFeed(user: SessionUser): Promise<{ items: FeedItem[]; unread: number }> {
  const membership = await findMembership(user);
  if (!membership) return { items: [], unread: 0 };
  const supabase = await createUserClient();
  const own = <Q extends { eq: (c: string, v: string) => Q }>(q: Q) =>
    q.eq("profile_id", user.id).eq("brand_id", membership.brand_id);
  const [list, count] = await Promise.all([
    own(
      supabase
        .from("brand_notifications")
        .select("id, kind, campaign_id, application_id, data, created_at, read_at"),
    )
      .order("created_at", { ascending: false })
      .limit(FEED_SIZE),
    own(supabase.from("brand_notifications").select("id", { count: "exact", head: true })).is(
      "read_at",
      null,
    ),
  ]);
  if (missing(list.error)) return { items: [], unread: 0 };
  if (list.error) throw list.error;
  if (count.error) throw count.error;
  return { items: list.data as FeedItem[], unread: count.count ?? 0 };
}

/** Marks the given notifications (or all of them) as read. RLS keeps it to the member's own rows. */
export async function markFeedRead(user: SessionUser, input: BrandFeedReadInput) {
  const supabase = await createUserClient();
  const read_at = new Date().toISOString();
  let q = supabase
    .from("brand_notifications")
    .update({ read_at })
    .eq("profile_id", user.id)
    .is("read_at", null);
  if (input.ids) q = q.in("id", input.ids);
  const { error } = await q;
  if (error && !missing(error)) throw error;
  return { read_at };
}

type Member = { id: string; role: string };

async function members(brandId: string): Promise<Member[]> {
  const { data, error } = await createAdminClient()
    .from("brand_members")
    .select("profile_id, role")
    .eq("brand_id", brandId);
  if (error) throw error;
  return data.map((m) => ({ id: m.profile_id, role: m.role }));
}

/** One in-app row per member. Service role: members cannot write each other's notifications. */
async function pushFeed(
  brandId: string,
  to: Member[],
  event: { kind: BrandFeedKind; campaign_id?: string; application_id?: string; data: FeedItem["data"] },
) {
  if (!to.length) return;
  const { error } = await createAdminClient()
    .from("brand_notifications")
    .insert(
      to.map((m) => ({
        profile_id: m.id,
        brand_id: brandId,
        kind: event.kind,
        campaign_id: event.campaign_id ?? null,
        application_id: event.application_id ?? null,
        data: event.data as NonNullable<Json>,
      })),
    );
  if (error && !missing(error)) console.warn("[brand notify] feed failed", error.code);
}

// ── E-mail ─────────────────────────────────────────────────────────────────

/**
 * Takes today's (Baku) slot for this listing and kind. False when it is already taken (an e-mail went
 * out today), the log table is not there yet, or the insert failed: in all three no e-mail is sent.
 */
async function claim(campaignId: string, kind: CappedNotification | "new_application"): Promise<boolean> {
  const { error } = await createAdminClient()
    .from("brand_notification_log")
    .insert({ campaign_id: campaignId, kind, day: bakuToday() });
  if (!error) return true;
  if (error.code !== "23505" && !missing(error)) console.warn("[brand notify] log failed", error.code);
  return false;
}

type CountedKind = "new_application" | "daily_summary";

/**
 * Takes the person's next slot of the day under `cap` (one atomic call). The slot number (1, 2, ...),
 * 0 when the day is full or the call failed, `null` when the function is not in the database yet.
 */
async function take(profileId: string, kind: CountedKind, day: string, cap: number): Promise<number | null> {
  const { data, error } = await createAdminClient().rpc("brand_email_take", {
    p: profileId,
    k: kind,
    d: day,
    cap,
  });
  if (missing(error)) return null;
  if (error) {
    console.warn("[brand notify] take failed", error.code);
    return 0;
  }
  return data ?? 0;
}

/** Gives the slot back: the e-mail did not go out, so it does not count (D4). */
async function release(profileId: string, kind: CountedKind, day: string) {
  const { error } = await createAdminClient().rpc("brand_email_release", { p: profileId, k: kind, d: day });
  if (error && !missing(error)) console.warn("[brand notify] release failed", error.code);
}

type Recipient = {
  id: string;
  email: string;
  lang: EmailLang;
  /** The settings link token; null before the migration. */
  token: string | null;
  prefs: BrandNotificationPrefs;
};

const wants = (prefs: BrandNotificationPrefs, kind: BrandEmailKind) =>
  kind === "new_application" ? prefs.new_application_mode !== "off" : prefs[kind];

/**
 * Of these members, the ones who want this kind of e-mail, with address, language, settings and token.
 * Service role: e-mails live in auth, and the other members' settings and tokens are not readable by
 * anyone but the server. Everyone e-mailed gets a settings row, so their e-mail can carry the link.
 */
async function recipients(to: Member[], kind: BrandEmailKind): Promise<Recipient[]> {
  const admin = createAdminClient();
  const ids = [...new Set(to.map((m) => m.id))];
  if (!ids.length) return [];
  const created = await admin.from("brand_notification_prefs").upsert(
    ids.map((profile_id) => ({ profile_id })),
    { onConflict: "profile_id", ignoreDuplicates: true },
  );
  if (created.error && !missing(created.error))
    console.warn("[brand notify] prefs rows failed", created.error.code);

  const [prefs, profiles] = await Promise.all([
    admin.from("brand_notification_prefs").select("*").in("profile_id", ids),
    admin.from("profiles").select("id, locale, status").in("id", ids),
  ]);
  if (prefs.error && !missing(prefs.error)) throw prefs.error;
  if (profiles.error) throw profiles.error;
  const rows = new Map(
    ((prefs.data ?? []) as Record<string, unknown>[]).map((r) => [r.profile_id as string, r]),
  );
  const wanted = profiles.data
    .filter((p) => p.status === "active")
    .map((p) => ({ profile: p, row: rows.get(p.id), prefs: toPrefs(rows.get(p.id)) }))
    .filter((p) => wants(p.prefs, kind));

  // One by one: a team never goes over Resend's or Auth's per-second limits.
  const out: Recipient[] = [];
  for (const w of wanted) {
    const { data } = await admin.auth.admin.getUserById(w.profile.id);
    const email = data.user?.email;
    if (!email) continue;
    const token = typeof w.row?.email_token === "string" ? w.row.email_token : null;
    out.push({ id: w.profile.id, email, lang: toEmailLang(w.profile.locale), token, prefs: w.prefs });
  }
  return out;
}

/** An e-mail to each member who wants this kind, one after another (D14). How many went out. */
async function email(
  to: Member[],
  kind: Exclude<BrandNotification, "new_application">,
  vars: { title?: string; name?: string; campaignId?: string; applicationId?: string },
): Promise<number> {
  let sent = 0;
  for (const r of await recipients(to, kind))
    if (
      await sendBrandNotification({
        kind,
        to: r.email,
        profileId: r.id,
        lang: r.lang,
        token: r.token,
        ...vars,
      })
    )
      sent += 1;
  return sent;
}

const warn = (kind: BrandFeedKind | "daily_summary", e: unknown) =>
  console.warn(`[brand notify] ${kind} failed`, e instanceof Error ? e.name : "unknown");

async function listing(campaignId: string) {
  const { data, error } = await createAdminClient()
    .from("campaigns")
    .select("id, title, brand_id")
    .eq("id", campaignId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function creatorName(creatorId: string) {
  const { data } = await createAdminClient()
    .from("creators")
    .select("display_name")
    .eq("id", creatorId)
    .maybeSingle();
  return data?.display_name ?? undefined;
}

/**
 * New-application e-mails, by each person's mode: every one, or the first 5 or 10 of the Baku day.
 * A slot is taken before sending and given back when Resend refuses, so only e-mails that went out count
 * (D2, D4). The last slot's e-mail says the rest of the day goes to the panel (D3).
 */
async function emailNewApplication(team: Member[], vars: { title: string; campaignId: string }) {
  const day = bakuToday();
  // Before the migration: the old cap, one e-mail per listing per day for the whole team.
  let legacy: Promise<boolean> | undefined;
  for (const r of await recipients(team, "new_application")) {
    const cap = NEW_APPLICATION_CAP[r.prefs.new_application_mode];
    const base = {
      kind: "new_application" as const,
      to: r.email,
      profileId: r.id,
      lang: r.lang,
      token: r.token,
      ...vars,
    };
    if (cap === null) {
      await sendBrandNotification(base);
      continue;
    }
    const slot = await take(r.id, "new_application", day, cap);
    if (slot === null) {
      legacy ??= claim(vars.campaignId, "new_application");
      if (await legacy) await sendBrandNotification(base);
      continue;
    }
    if (slot === 0) continue;
    if (!(await sendBrandNotification({ ...base, last: slot === cap })))
      await release(r.id, "new_application", day);
  }
}

// ── Events ─────────────────────────────────────────────────────────────────

/**
 * A creator applied: every member sees it in the feed; the e-mail goes at most once per listing per
 * day and carries only the listing title and a link (contact privacy). Never throws.
 */
export async function notifyNewApplication(
  campaignId: string,
  applicationId: string,
  creatorId: string,
): Promise<void> {
  try {
    const l = await listing(campaignId);
    if (!l?.title) return;
    const team = await members(l.brand_id);
    const name = await creatorName(creatorId);
    await pushFeed(l.brand_id, team, {
      kind: "new_application",
      campaign_id: l.id,
      application_id: applicationId,
      data: { title: l.title, ...(name && { name }) },
    });
    await emailNewApplication(team, { title: l.title, campaignId: l.id });
  } catch (e) {
    warn("new_application", e);
  }
}

/**
 * A creator sent the link to their published video: feed for everyone and an e-mail for each video
 * (to members who left this kind on), linking to that application. Never throws.
 */
export async function notifyPostSubmitted(applicationId: string): Promise<void> {
  try {
    const { data: app, error } = await createAdminClient()
      .from("applications")
      .select("id, campaign_id, creator_id")
      .eq("id", applicationId)
      .maybeSingle();
    if (error) throw error;
    if (!app) return;
    const l = await listing(app.campaign_id);
    if (!l?.title) return;
    const team = await members(l.brand_id);
    const name = await creatorName(app.creator_id);
    await pushFeed(l.brand_id, team, {
      kind: "post_submitted",
      campaign_id: l.id,
      application_id: app.id,
      data: { title: l.title, ...(name && { name }) },
    });
    // Every uploaded video is e-mailed (founder, 2026-12-19): one per application, so no daily cap.
    await email(team, "post_submitted", { title: l.title, name, applicationId: app.id });
  } catch (e) {
    warn("post_submitted", e);
  }
}

/**
 * Someone accepted an invitation: the rest of the team sees it in the feed and gets an e-mail (joins
 * are rare, no cap). The name is the one they gave, or their e-mail. Never throws.
 */
export async function notifyTeamJoined(brandId: string, joinerId: string): Promise<void> {
  try {
    const admin = createAdminClient();
    const [team, profile, auth] = await Promise.all([
      members(brandId),
      admin.from("profiles").select("full_name").eq("id", joinerId).maybeSingle(),
      admin.auth.admin.getUserById(joinerId),
    ]);
    const name = profile.data?.full_name || auth.data.user?.email || undefined;
    const others = team.filter((m) => m.id !== joinerId);
    await pushFeed(brandId, others, { kind: "team_joined", data: { ...(name && { name }) } });
    await email(others, "team_joined", { name });
  } catch (e) {
    warn("team_joined", e);
  }
}

/**
 * Daily (cron): live listings whose deadline is in exactly 3 Baku days. Returns how many listings were
 * announced in this run and how many e-mails went out. Never throws.
 */
export async function notifyDeadlines(): Promise<{ listings: number; emails: number }> {
  const result = { listings: 0, emails: 0 };
  try {
    const { data, error } = await createAdminClient()
      .from("campaigns")
      .select("id, title, brand_id")
      .eq("status", "published")
      .is("archived_at", null)
      .eq("deadline", bakuToday(new Date(Date.now() + DEADLINE_DAYS * DAY)));
    if (error) throw error;
    for (const l of data) {
      try {
        if (!l.title || !(await claim(l.id, "deadline_soon"))) continue;
        result.listings += 1;
        const team = await members(l.brand_id);
        await pushFeed(l.brand_id, team, {
          kind: "deadline_soon",
          campaign_id: l.id,
          data: { title: l.title },
        });
        result.emails += await email(team, "deadline_soon", { title: l.title, campaignId: l.id });
      } catch (e) {
        warn("deadline_soon", e);
      }
    }
  } catch (e) {
    warn("deadline_soon", e);
  }
  return result;
}

/** The end of the summary window this run covers: the latest 19:00 Baku at or before `now`. */
export function summaryWindowEnd(now: Date): Date {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), SUMMARY_HOUR_UTC));
  return now < end ? new Date(end.getTime() - DAY) : end;
}

/**
 * Daily (cron, 19:00 Baku): to each person whose summary is on, the applications that arrived from 19:00
 * yesterday to 19:00 today, per listing (D5–D7). Nothing new: no e-mail. The day's slot is taken first
 * and given back on failure, so a retried run never sends twice. Never throws.
 */
export async function sendDailySummaries(now = new Date()): Promise<{ brands: number; emails: number }> {
  const result = { brands: 0, emails: 0 };
  try {
    const end = summaryWindowEnd(now);
    const start = new Date(end.getTime() - DAY);
    const day = bakuToday(end);
    const { data, error } = await createAdminClient()
      .from("applications")
      .select("id, campaign:campaigns!inner(id, title, brand_id)")
      .gte("created_at", start.toISOString())
      .lt("created_at", end.toISOString());
    if (error) throw error;

    const byBrand = new Map<string, Map<string, SummaryListing>>();
    for (const a of data) {
      const c = a.campaign;
      const listings = byBrand.get(c.brand_id) ?? new Map<string, SummaryListing>();
      const l = listings.get(c.id) ?? { title: c.title, count: 0 };
      l.count += 1;
      listings.set(c.id, l);
      byBrand.set(c.brand_id, listings);
    }

    for (const [brandId, listings] of byBrand) {
      try {
        result.brands += 1;
        const team = await members(brandId);
        for (const r of await recipients(team, "daily_summary")) {
          // Before the migration there is no counter: no summary at all.
          if (!(await take(r.id, "daily_summary", day, 1))) continue;
          const mail = buildBrandSummary({ lang: r.lang, listings: [...listings.values()], token: r.token });
          if (
            await deliverBrandEmail({
              kind: "daily_summary",
              to: r.email,
              profileId: r.id,
              lang: r.lang,
              mail,
            })
          )
            result.emails += 1;
          else await release(r.id, "daily_summary", day);
        }
      } catch (e) {
        warn("daily_summary", e);
      }
    }
  } catch (e) {
    warn("daily_summary", e);
  }
  return result;
}
