import "server-only";
import { after } from "next/server";
import { track, trackException } from "@/server/analytics";
import { missing } from "@/server/db/missing";
import { createAdminClient } from "@/server/db/supabase";
import { declineExpired, emailResult } from "./application-results";
import { bakuToday } from "./campaigns";

/**
 * Listings that ended without a decision (founders, 2026-12-30). The deadline is the last day; the morning after
 * it (09:00 Baku, the brand-deadlines cron) the listing closes, and every creator the brand neither accepted
 * nor answered is declined with the reason "expired" and gets an e-mail that says so.
 *
 * Safe to repeat: it always starts from the creators without an answer and the e-mails not sent yet, so the
 * next day finishes what a failed run left. Only approved brands (spec "Application results", D8): the others
 * could not answer, and their creators wait for the approval.
 */

const DAY = 86_400_000;
/** A listing that ended longer ago is declined quietly: an e-mail about it would only puzzle the creator. */
const EMAIL_DAYS = 14;
/** An e-mail that did not go out is tried again for this long. */
const RETRY_DAYS = 3;

/** Never throws. How many listings were closed and how many creators were declined; the e-mails follow after. */
export async function closeEndedListings(): Promise<{ listings: number; declined: number; failed: number }> {
  const result = { listings: 0, declined: 0, failed: 0 };
  try {
    const today = bakuToday();
    for (const l of await endedListings(today)) {
      try {
        const declined = await declineExpired(l.id);
        result.declined += declined;
        // Last: a listing that is still open is found again tomorrow.
        if (l.status !== "closed" && (await close(l.id, today))) {
          result.listings += 1;
          await track(l.by, "campaign_status_changed", {
            campaign_id: l.id,
            brand_id: l.brand_id,
            from: l.status,
            to: "closed",
            auto: true,
          });
        }
        if (declined) await track(l.by, "applications_expired", { campaign_id: l.id, count: declined });
      } catch (e) {
        result.failed += 1;
        report(e, l.id);
      }
    }
  } catch (e) {
    result.failed += 1;
    report(e);
  }
  after(emailExpired);
  return result;
}

function report(e: unknown, campaignId?: string) {
  console.error("[ended listings]", e instanceof Error ? e.message : (e as { code?: string })?.code);
  trackException(e, null, null, {
    operation: "close_ended_listings",
    ...(campaignId && { campaign_id: campaignId }),
  });
}

type Ended = { id: string; brand_id: string; status: string; by: string };

/**
 * Live and paused listings past their deadline, and closed ones that still have somebody waiting (closed by the
 * admin panel, or a close that failed halfway).
 */
async function endedListings(today: string): Promise<Ended[]> {
  const admin = createAdminClient();
  const [live, waiting] = await Promise.all([
    admin
      .from("campaigns")
      .select("id, brand_id, status, brand:brands!inner(profile_id, review_status)")
      .in("status", ["published", "paused"])
      .lt("deadline", today)
      .eq("brand.review_status", "approved")
      .order("deadline"),
    admin
      .from("applications")
      .select(
        "campaign:campaigns!inner(id, brand_id, status, deadline, brand:brands!inner(profile_id, review_status))",
      )
      .is("result", null)
      .eq("campaign.status", "closed")
      .lt("campaign.deadline", today)
      .eq("campaign.brand.review_status", "approved"),
  ]);
  if (live.error) throw live.error;
  if (waiting.error) throw waiting.error;
  const found = [...live.data, ...waiting.data.map((a) => a.campaign)];
  return [
    ...new Map(
      found.map((c) => [c.id, { id: c.id, brand_id: c.brand_id, status: c.status, by: c.brand.profile_id }]),
    ).values(),
  ];
}

/** False: the brand moved the deadline or closed it meanwhile. */
async function close(id: string, today: string) {
  const { data, error } = await createAdminClient()
    .from("campaigns")
    .update({ status: "closed" })
    .eq("id", id)
    .in("status", ["published", "paused"])
    .lt("deadline", today)
    .select("id");
  if (error) throw error;
  return data.length > 0;
}

/**
 * The e-mails, one after another (Resend's and Auth's per-second limits), read from the database and not from
 * this run: a restart in the middle loses none. `emailResult` sends each at most once. Never throws.
 */
export async function emailExpired(): Promise<number> {
  let sent = 0;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("applications")
      .select("id, campaign:campaigns!inner(deadline)")
      .eq("result", "declined")
      .eq("result_reason", "expired")
      .gte("result_at", new Date(Date.now() - RETRY_DAYS * DAY).toISOString())
      .gte("campaign.deadline", bakuToday(new Date(Date.now() - EMAIL_DAYS * DAY)))
      .order("result_at");
    if (error) throw error;
    for (let i = 0; i < data.length; i += 100) {
      const ids = data.slice(i, i + 100).map((a) => a.id);
      const done = await admin
        .from("application_result_emails")
        .select("application_id")
        .eq("result", "declined")
        .in("application_id", ids);
      if (done.error && !missing(done.error)) throw done.error;
      const mailed = new Set(done.data?.map((r) => r.application_id));
      for (const id of ids) if (!mailed.has(id) && (await emailResult(id, "declined"))) sent += 1;
    }
  } catch (e) {
    report(e);
  }
  return sent;
}
