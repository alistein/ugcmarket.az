import "server-only";
import { creatorCompleteness } from "@/lib/creator-completeness";
import { env } from "@/lib/env";
import type { CreatorSignalKind } from "@/schemas";
import { isEnabledNetwork } from "@/schemas";
import { track } from "@/server/analytics";
import { missing } from "@/server/db/missing";
import { createAdminClient } from "@/server/db/supabase";
import {
  buildCreatorDigest,
  buildCreatorInterest,
  type DigestListing,
  type InterestItem,
} from "@/server/emails/creator-interest";
import { sendSystemEmail } from "@/server/emails/log";
import { toEmailLang } from "@/server/emails/shell";
import { creatorPrefs } from "./application-results";

/**
 * Creator interest e-mails (spec "Creator interest notifications", D5–D13). `runCreatorEmails()` runs
 * every 15 minutes (`/api/cron/creator-emails`, triggered by Supabase pg_cron, D10) and does two passes:
 *
 * - Interest: a creator's first unhandled signal opens a 90-minute batch (D5); when it closes, one e-mail
 *   names every brand in it (D2). Only 10:00–21:00 Baku (D6), at most 2 a Baku day (D7; the rest wait for
 *   tomorrow), and after 5 in 7 days the rest of the week is left to the digest (D13).
 * - Digest: from Monday 11:00 Baku (Tuesday catches up), each creator with an approved or pending
 *   profile gets one e-mail about the past 7 days (D11, D12). Claimed per creator and week, so ticks
 *   share the work and nobody gets two.
 *
 * Service role throughout: signals and sends are closed tables, and the cron has no user.
 */

const MIN = 60_000;
const DAY = 86_400_000;
const BAKU_MS = 4 * 3_600_000;
export const BATCH_WAIT_MS = 90 * MIN;
export const SEND_WINDOW = { start: 10 * 60, end: 21 * 60 } as const;
export const DIGEST_START = 11 * 60;
export const DAILY_INTEREST_CAP = 2;
export const FOLD_AFTER = 5;
/** Per tick: keeps the function short and Resend under its rate limit. */
const CREATORS_PER_TICK = 40;
const DIGESTS_PER_TICK = 60;
const SEND_PAUSE_MS = 550;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ── Baku time ───────────────────────────────────────────────────────────────

const baku = (t: Date) => new Date(t.getTime() + BAKU_MS);
export const bakuMinute = (t: Date) => baku(t).getUTCHours() * 60 + baku(t).getUTCMinutes();
/** 0 = Sunday, 1 = Monday. */
export const bakuWeekday = (t: Date) => baku(t).getUTCDay();
export const bakuDate = (t: Date) => baku(t).toISOString().slice(0, 10);
export const bakuMidnight = (t: Date) => {
  const b = baku(t);
  return new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate()) - BAKU_MS);
};
export const inSendWindow = (t: Date) => {
  const m = bakuMinute(t);
  return m >= SEND_WINDOW.start && m < SEND_WINDOW.end;
};
/** The Monday (Baku date) of the week `t` falls in. */
export function weekOf(t: Date) {
  const offset = (bakuWeekday(t) + 6) % 7;
  return bakuDate(new Date(t.getTime() - offset * DAY));
}
/** Monday from 11:00 or Tuesday, inside the window: when digests go. */
export function digestOpen(t: Date) {
  const d = bakuWeekday(t);
  return inSendWindow(t) && ((d === 1 && bakuMinute(t) >= DIGEST_START) || d === 2);
}
/** Whole days from today (Baku) to a YYYY-MM-DD deadline. */
export const daysUntil = (deadline: string, t: Date) =>
  Math.round((Date.parse(deadline) - Date.parse(bakuDate(t))) / DAY);

// ── The creator ─────────────────────────────────────────────────────────────

const CREATOR_FIELDS =
  "id, profile_id, review_status, avatar_url, display_name, handle, birth_year, gender, city, bio, categories, languages, paid_open, barter_open, repost_open, shoot_options, creator_socials(network), portfolio_items(network), creator_prices(format), creator_contacts(phone)";

type Recipient = {
  creatorId: string;
  profileId: string;
  email: string;
  lang: ReturnType<typeof toEmailLang>;
  categories: string[];
  city: string | null;
  percent: number;
  prefs: Awaited<ReturnType<typeof creatorPrefs>>;
};

/** Everything an e-mail to this creator needs, or null when they can't get one (no address, blocked). */
async function recipient(creatorId: string): Promise<Recipient | null> {
  const admin = createAdminClient();
  const { data: c, error } = await admin
    .from("creators")
    .select(CREATOR_FIELDS)
    .eq("id", creatorId)
    .maybeSingle();
  if (error) throw error;
  if (!c || c.review_status === "rejected") return null;
  const [{ data: profile }, { data: auth }, prefs] = await Promise.all([
    admin.from("profiles").select("locale, status").eq("id", c.profile_id).maybeSingle(),
    admin.auth.admin.getUserById(c.profile_id),
    creatorPrefs(c.profile_id),
  ]);
  const email = auth.user?.email;
  if (!email || profile?.status !== "active") return null;
  const contacts = Array.isArray(c.creator_contacts) ? c.creator_contacts[0] : c.creator_contacts;
  const percent = creatorCompleteness({
    ...c,
    creator_socials: c.creator_socials.filter((s) => isEnabledNetwork(s.network)),
    portfolio_items: c.portfolio_items.filter((p) => isEnabledNetwork(p.network)),
    contact_phone: contacts?.phone ?? null,
  }).total;
  return {
    creatorId,
    profileId: c.profile_id,
    email,
    lang: toEmailLang(profile.locale),
    categories: c.categories ?? [],
    city: c.city,
    percent,
    prefs,
  };
}

// ── Signals → items ─────────────────────────────────────────────────────────

type SignalRow = {
  id: string;
  creator_id: string;
  brand_id: string;
  kind: string;
  created_at: string;
  handled: string | null;
  brand: { name: string; review_status: string } | { name: string; review_status: string }[] | null;
  campaign: { title: string | null } | { title: string | null }[] | null;
};
const SIGNAL_FIELDS =
  "id, creator_id, brand_id, kind, created_at, handled, brand:brands(name, review_status), campaign:campaigns(title)";
const one = <T>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);
const approved = (s: SignalRow) => one(s.brand)?.review_status === "approved";

/** One item per brand, its kinds and the first listing title it came with. */
export function groupByBrand(signals: SignalRow[]): InterestItem[] {
  const byBrand = new Map<string, InterestItem>();
  for (const s of signals) {
    const brand = one(s.brand);
    if (!brand) continue;
    const item = byBrand.get(s.brand_id) ?? { brand: brand.name, kinds: [], title: null };
    const kind = s.kind as CreatorSignalKind;
    if (!item.kinds.includes(kind)) item.kinds.push(kind);
    item.title ??= one(s.campaign)?.title ?? null;
    byBrand.set(s.brand_id, item);
  }
  return [...byBrand.values()];
}

async function markSignals(ids: string[], handled: "emailed" | "folded" | "off" | "failed", onlyNew = true) {
  if (ids.length === 0) return [];
  let q = createAdminClient()
    .from("creator_signals")
    .update({ handled, handled_at: new Date().toISOString() })
    .in("id", ids);
  if (onlyNew) q = q.is("handled", null);
  const { data, error } = await q.select("id");
  if (error) throw error;
  return data.map((r) => r.id);
}

async function sendsSince(creatorId: string, kind: "interest", since: Date) {
  const { count, error } = await createAdminClient()
    .from("creator_interest_sends")
    .select("id", { count: "exact", head: true })
    .eq("creator_id", creatorId)
    .eq("kind", kind)
    .eq("sent", true)
    .gte("created_at", since.toISOString());
  if (error) throw error;
  return count ?? 0;
}

// ── Pass 1: interest e-mails ────────────────────────────────────────────────

export async function sendInterestEmails(now = new Date()) {
  const result = { sent: 0, folded: 0, off: 0, waiting: 0 };
  if (!inSendWindow(now)) return result;
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("creator_signals")
    .select(SIGNAL_FIELDS)
    .is("handled", null)
    .order("created_at")
    .limit(2000);
  if (missing(error)) return result;
  if (error) throw error;
  const pending = data as unknown as SignalRow[];

  // Older than a week: the digest has told them already.
  const stale = pending.filter((s) => now.getTime() - Date.parse(s.created_at) > 7 * DAY).map((s) => s.id);
  result.folded += (await markSignals(stale, "folded")).length;

  const byCreator = new Map<string, SignalRow[]>();
  for (const s of pending) {
    if (stale.includes(s.id)) continue;
    byCreator.set(s.creator_id, [...(byCreator.get(s.creator_id) ?? []), s]);
  }
  // A batch closes 90 minutes after its first signal (D5).
  const due = [...byCreator.entries()].filter(
    ([, list]) => now.getTime() - Date.parse(list[0]!.created_at) >= BATCH_WAIT_MS,
  );
  result.waiting = byCreator.size - due.length;

  for (const [creatorId, list] of due.slice(0, CREATORS_PER_TICK)) {
    try {
      const off = list.filter((s) => !approved(s)).map((s) => s.id);
      const live = list.filter(approved);
      result.off += (await markSignals(off, "off")).length;
      if (live.length === 0) continue;

      const to = await recipient(creatorId);
      if (!to || !to.prefs.brand_interest) {
        result.off += (
          await markSignals(
            live.map((s) => s.id),
            "off",
          )
        ).length;
        continue;
      }
      // 5 in 7 days: the rest of the week goes to the digest (D13).
      if ((await sendsSince(creatorId, "interest", new Date(now.getTime() - 7 * DAY))) >= FOLD_AFTER) {
        result.folded += (
          await markSignals(
            live.map((s) => s.id),
            "folded",
          )
        ).length;
        continue;
      }
      // 2 a Baku day (D7): the rest waits for tomorrow's first batch.
      if ((await sendsSince(creatorId, "interest", bakuMidnight(now))) >= DAILY_INTEREST_CAP) {
        result.waiting += 1;
        continue;
      }

      // The claim: a second run at the same time finds them handled.
      const claimed = new Set(
        await markSignals(
          live.map((s) => s.id),
          "emailed",
        ),
      );
      const mine = live.filter((s) => claimed.has(s.id));
      if (mine.length === 0) continue;

      const items = groupByBrand(mine);
      const mail = buildCreatorInterest({
        lang: to.lang,
        categories: to.categories,
        profilePercent: to.percent,
        token: to.prefs.token,
        items,
      });
      const sent = await sendSystemEmail({
        template: "creator-brand-interest",
        to: to.email,
        profileId: to.profileId,
        lang: to.lang,
        mail,
        devLink: mail.url,
      });
      // Not taken (suppressed address, Resend error): no retry, so nobody gets it twice.
      if (!sent) await markSignals([...claimed], "failed", false);
      await admin
        .from("creator_interest_sends")
        .insert({ creator_id: creatorId, kind: "interest", signals: mine.length, sent });
      if (sent) {
        result.sent += 1;
        await track(to.profileId, "creator_interest_emailed", { brands: items.length, signals: mine.length });
        await sleep(SEND_PAUSE_MS);
      }
    } catch (e) {
      console.warn("[creator interest] failed", e instanceof Error ? e.message : "unknown");
    }
  }
  return result;
}

// ── Pass 2: the weekly digest ───────────────────────────────────────────────

type ListingRow = {
  id: string;
  slug: string | null;
  title: string;
  category: string;
  city: string | null;
  deadline: string;
  compensation_type: string;
  compensation_value: number | null;
  currency: string;
  brand: { name: string } | { name: string }[] | null;
};

/** Up to 5 of the week's new listings: the creator's categories and city first, else any (aggressive, D11). */
export function pickListings(
  all: ListingRow[],
  categories: string[],
  city: string | null,
  applied: Set<string>,
) {
  const open = all.filter((l) => !applied.has(l.id));
  const fits = open.filter(
    (l) =>
      (categories.length === 0 || categories.includes(l.category)) && (!l.city || !city || l.city === city),
  );
  return (fits.length ? fits : open).slice(0, 5);
}

async function applicationsOf(creatorId: string, since: Date) {
  const admin = createAdminClient();
  const full = await admin
    .from("applications")
    .select("campaign_id, result, result_reason, result_at")
    .eq("creator_id", creatorId);
  let rows: {
    campaign_id: string;
    result?: string | null;
    result_reason?: string | null;
    result_at?: string | null;
  }[];
  if (missing(full.error)) {
    // Before the results migration: every application is still open.
    const plain = await admin.from("applications").select("campaign_id").eq("creator_id", creatorId);
    if (plain.error) throw plain.error;
    rows = plain.data;
  } else {
    if (full.error) throw full.error;
    rows = full.data;
  }
  const recent = (r: (typeof rows)[number]) => !!r.result_at && Date.parse(r.result_at) >= since.getTime();
  return {
    campaignIds: new Set(rows.map((r) => r.campaign_id)),
    counts: {
      open: rows.filter((r) => !r.result).length,
      accepted: rows.filter((r) => r.result === "accepted" && recent(r)).length,
      // "Another creator was chosen": not when the listing ended with no decision.
      declined: rows.filter((r) => r.result === "declined" && r.result_reason !== "expired" && recent(r))
        .length,
    },
  };
}

export async function sendWeeklyDigests(now = new Date()) {
  const result = { sent: 0, skipped: 0, left: 0 };
  if (!digestOpen(now)) return result;
  const admin = createAdminClient();
  const week = weekOf(now);
  const since = new Date(now.getTime() - 7 * DAY);

  const done = await admin
    .from("creator_interest_sends")
    .select("creator_id")
    .eq("kind", "digest")
    .eq("week", week);
  if (missing(done.error)) return result;
  if (done.error) throw done.error;
  const handled = new Set(done.data.map((r) => r.creator_id));

  const { data: creators, error } = await admin
    .from("creators")
    .select("id")
    .in("review_status", ["approved", "pending"])
    .order("created_at");
  if (error) throw error;
  const todo = creators.filter((c) => !handled.has(c.id));
  result.left = Math.max(0, todo.length - DIGESTS_PER_TICK);
  if (todo.length === 0) return result;

  const { data: listings, error: listingsError } = await admin
    .from("campaigns")
    .select(
      "id, slug, title, category, city, deadline, compensation_type, compensation_value, currency, brand:brands(name)",
    )
    .eq("status", "published")
    .gte("published_at", since.toISOString())
    .gte("deadline", bakuDate(now))
    .order("published_at", { ascending: false })
    .limit(200);
  if (listingsError) throw listingsError;

  for (const { id: creatorId } of todo.slice(0, DIGESTS_PER_TICK)) {
    try {
      // The claim: one digest per creator and week (unique index).
      const claim = await admin
        .from("creator_interest_sends")
        .insert({ creator_id: creatorId, kind: "digest", week, sent: false })
        .select("id")
        .single();
      if (claim.error) {
        if (claim.error.code !== "23505") throw claim.error;
        continue;
      }
      const to = await recipient(creatorId);
      if (!to || !to.prefs.weekly_digest) {
        result.skipped += 1;
        continue;
      }

      const [{ data: signals, error: signalsError }, apps] = await Promise.all([
        admin
          .from("creator_signals")
          .select(SIGNAL_FIELDS)
          .eq("creator_id", creatorId)
          .gte("created_at", since.toISOString())
          .order("created_at"),
        applicationsOf(creatorId, since),
      ]);
      if (signalsError) throw signalsError;
      const interest = groupByBrand((signals as unknown as SignalRow[]).filter(approved));
      const picked: DigestListing[] = pickListings(
        listings as unknown as ListingRow[],
        to.categories,
        to.city,
        apps.campaignIds,
      ).map((l) => ({
        title: l.title,
        url: `${env.siteUrl}/${to.lang}/campaigns/${l.slug ?? l.id}`,
        brand: one(l.brand)?.name ?? null,
        pay: { type: l.compensation_type, value: l.compensation_value, currency: l.currency },
        daysLeft: Math.max(0, daysUntil(l.deadline, now)),
      }));

      const mail = buildCreatorDigest({
        lang: to.lang,
        categories: to.categories,
        profilePercent: to.percent,
        token: to.prefs.token,
        interest,
        applications: apps.counts,
        listings: picked,
      });
      if (!mail) {
        result.skipped += 1;
        continue;
      }
      const sent = await sendSystemEmail({
        template: "creator-weekly-digest",
        to: to.email,
        profileId: to.profileId,
        lang: to.lang,
        mail,
        devLink: mail.url,
      });
      await admin
        .from("creator_interest_sends")
        .update({ sent, signals: signals.length })
        .eq("id", claim.data.id);
      if (sent) {
        result.sent += 1;
        await track(to.profileId, "creator_digest_emailed", {
          brands: interest.length,
          listings: picked.length,
          week,
        });
        await sleep(SEND_PAUSE_MS);
      } else result.skipped += 1;
    } catch (e) {
      console.warn("[creator digest] failed", e instanceof Error ? e.message : "unknown");
    }
  }
  return result;
}

export async function runCreatorEmails(now = new Date()) {
  const interest = await sendInterestEmails(now);
  const digest = await sendWeeklyDigests(now);
  return { interest, digest };
}
