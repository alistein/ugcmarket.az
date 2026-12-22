import "server-only";
import { after } from "next/server";
import { PostHog } from "posthog-node";
import { env } from "@/lib/env";

let instance: PostHog | null = null;

function client() {
  if (!env.posthogKey) return null;
  instance ??= new PostHog(env.posthogKey, { host: env.posthogHost, flushAt: 1, flushInterval: 0 });
  return instance;
}

/**
 * Server-side events for the MVP hypotheses (H1–H6). Fire from services, not the UI,
 * so the numbers can't be skipped by ad blockers.
 */
export type AnalyticsEvent =
  | "signup_completed"
  | "role_selected"
  | "creator_profile_completed"
  | "brand_profile_completed"
  | "campaign_created"
  | "campaign_published"
  | "campaign_submitted_for_review"
  | "campaign_status_changed"
  | "application_created"
  | "applicants_viewed"
  | "application_status_changed"
  | "applications_declined_on_close"
  | "brand_member_invited"
  | "brand_member_joined"
  | "brand_deleted"
  | "contact_revealed"
  | "post_submitted"
  | "post_replaced"
  | "post_seen"
  | "post_confirmed"
  | "board_viewed"
  | "campaign_viewed"
  | "profile_prefilled"
  | "account_deleted"
  | "brand_email_prefs_changed"
  | "application_result_emailed"
  | "creator_email_prefs_changed"
  | "creator_signal_recorded"
  | "creator_interest_emailed"
  | "creator_digest_emailed"
  // Chat: ids and the side only, never the text.
  | "chat_message_sent"
  | "chat_reported";

type TrackOptions = {
  /** Person properties to set (role, city, ...), for segmenting every funnel. */
  set?: Record<string, unknown>;
};

/**
 * Queues the event and sends it after the response, so PostHog never adds latency to the API.
 * Safe to `await` (returns at once).
 */
export async function track(
  distinctId: string,
  event: AnalyticsEvent,
  props?: Record<string, unknown>,
  { set }: TrackOptions = {},
) {
  const ph = client();
  if (!ph) return;
  ph.capture({ distinctId, event, properties: { ...props, ...(set && { $set: set }) } });
  flushLater(ph);
}

/** An unexpected server error (the API's 500s), into PostHog error tracking. */
export function trackException(error: unknown, req: Request, distinctId?: string | null) {
  const ph = client();
  if (!ph) return;
  const url = new URL(req.url);
  ph.captureException(error, distinctId ?? anonymousIdOf(req) ?? undefined, {
    $current_url: url.href,
    method: req.method,
    path: url.pathname,
  });
  flushLater(ph);
}

function flushLater(ph: PostHog) {
  try {
    after(() => ph.flush());
  } catch {
    // Outside a request (scripts, tests): send now.
    void ph.flush();
  }
}

/**
 * The browser's anonymous PostHog id (sent by the board hooks as `x-posthog-id`), so signed-out
 * views can be counted and joined to the person after sign-up. Ignored unless it looks like one.
 */
export function anonymousIdOf(req: Request) {
  const id = req.headers.get("x-posthog-id");
  return id && /^[\w-]{8,64}$/.test(id) ? id : null;
}
