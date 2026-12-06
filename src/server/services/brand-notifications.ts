import "server-only";
import type {
  BrandFeedKind,
  BrandFeedReadInput,
  BrandNotification,
  BrandNotificationPrefs,
  BrandNotificationPrefsInput,
  CappedNotification,
} from "@/schemas";
import { BRAND_NOTIFICATIONS } from "@/schemas";
import type { SessionUser } from "@/server/auth";
import { missing } from "@/server/db/missing";
import { createAdminClient, createUserClient } from "@/server/db/supabase";
import { sendBrandNotification } from "@/server/emails/brand-notify";
import { toEmailLang } from "@/server/emails/shell";
import type { Json } from "@/types/database";
import { findMembership } from "./brands";
import { bakuToday } from "./campaigns";

/**
 * Notifications for a brand's team (wiki decisions/brand-dashboard, "Notifications").
 *
 * Two channels:
 * - In-app, the dashboard's "Bildirişlər": one `brand_notifications` row per member, with its own read
 *   state. Every event lands here, review results too (written by DB triggers on the admin's change).
 * - E-mail, for applications, videos, deadlines and team joins: each member's own switches
 *   (`brand_notification_prefs`; no row = everything on). `brand_notification_log` keeps listing
 *   e-mails to one per listing, per kind, per Baku day.
 *
 * Until the migrations are applied, preferences read as all on, the feed is empty and nothing is sent.
 */

const DEFAULTS: BrandNotificationPrefs = {
  new_application: true,
  post_submitted: true,
  deadline_soon: true,
  team_joined: true,
};
const COLUMNS = "new_application, post_submitted, deadline_soon, team_joined";
const DAY = 86_400_000;
/** A listing's team is told this many days before its deadline. */
const DEADLINE_DAYS = 3;
/** The feed shows this many latest notifications. */
const FEED_SIZE = 50;

// ── Preferences ────────────────────────────────────────────────────────────

/** Before 20261214100000 the row has only the first two switches: the rest read as on. */
const withDefaults = (row: Partial<BrandNotificationPrefs> | null): BrandNotificationPrefs => ({
  ...DEFAULTS,
  ...row,
});

export async function getNotificationPrefs(user: SessionUser): Promise<BrandNotificationPrefs> {
  const supabase = await createUserClient();
  const { data, error } = await supabase
    .from("brand_notification_prefs")
    .select(COLUMNS)
    .eq("profile_id", user.id)
    .maybeSingle();
  if (error && !missing(error)) throw error;
  return withDefaults(data);
}

/** Changes one or more switches of the signed-in member and returns all of them. */
export async function updateNotificationPrefs(
  user: SessionUser,
  input: BrandNotificationPrefsInput,
): Promise<BrandNotificationPrefs> {
  const supabase = await createUserClient();
  const change: Partial<BrandNotificationPrefs> = {};
  for (const k of BRAND_NOTIFICATIONS) if (input[k] !== undefined) change[k] = input[k];
  const update = () =>
    supabase
      .from("brand_notification_prefs")
      .update(change)
      .eq("profile_id", user.id)
      .select(COLUMNS)
      .maybeSingle();

  const updated = await update();
  // Not in the database yet: nothing is saved, the answer is what it would be.
  if (missing(updated.error)) return { ...DEFAULTS, ...change };
  if (updated.error) throw updated.error;
  if (updated.data) return withDefaults(updated.data);

  // First change: the row does not exist yet.
  const inserted = await supabase
    .from("brand_notification_prefs")
    .insert({ profile_id: user.id, ...change })
    .select(COLUMNS)
    .single();
  if (!inserted.error) return withDefaults(inserted.data);
  // Two first changes at once: the other one created the row.
  if (inserted.error.code !== "23505") throw inserted.error;
  const again = await update();
  if (again.error) throw again.error;
  return withDefaults(again.data ?? change);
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
async function claim(campaignId: string, kind: CappedNotification): Promise<boolean> {
  const { error } = await createAdminClient()
    .from("brand_notification_log")
    .insert({ campaign_id: campaignId, kind, day: bakuToday() });
  if (!error) return true;
  if (error.code !== "23505" && !missing(error)) console.warn("[brand notify] log failed", error.code);
  return false;
}

/**
 * Of these members, the ones who want this kind of e-mail, with address and language. Service role:
 * e-mails live in auth, and the other members' switches are not readable by anyone but themselves.
 */
async function recipients(to: Member[], kind: BrandNotification) {
  const admin = createAdminClient();
  const ids = to.map((m) => m.id);
  if (!ids.length) return [];
  const [prefs, profiles] = await Promise.all([
    admin.from("brand_notification_prefs").select("*").in("profile_id", ids),
    admin.from("profiles").select("id, locale, status").in("id", ids),
  ]);
  if (prefs.error && !missing(prefs.error)) throw prefs.error;
  if (profiles.error) throw profiles.error;
  const rows = (prefs.data ?? []) as Partial<Record<BrandNotification | "profile_id", unknown>>[];
  // A column that is not there yet (before the migration) reads as on.
  const off = new Set(rows.filter((p) => p[kind] === false).map((p) => p.profile_id as string));
  const wanted = profiles.data.filter((p) => p.status === "active" && !off.has(p.id));

  const users = await Promise.all(wanted.map((p) => admin.auth.admin.getUserById(p.id)));
  return wanted.flatMap((p, i) => {
    const email = users[i]?.data.user?.email;
    return email ? [{ email, lang: toEmailLang(p.locale) }] : [];
  });
}

async function email(
  to: Member[],
  kind: BrandNotification,
  vars: { title?: string; name?: string; campaignId?: string; applicationId?: string },
): Promise<number> {
  const list = await recipients(to, kind);
  const sent = await Promise.all(
    list.map((r) => sendBrandNotification({ kind, to: r.email, lang: r.lang, ...vars })),
  );
  return sent.filter(Boolean).length;
}

const warn = (kind: BrandFeedKind, e: unknown) =>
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
    if (await claim(l.id, "new_application"))
      await email(team, "new_application", { title: l.title, campaignId: l.id });
  } catch (e) {
    warn("new_application", e);
  }
}

/**
 * A creator sent the link to their published video: feed for everyone, an e-mail at most once per
 * listing per day, linking to that application. Never throws.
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
    if (await claim(l.id, "post_submitted"))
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
