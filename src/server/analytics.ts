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
  | "applications_expired"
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
  | "portfolio_folder_created"
  | "portfolio_brand_added"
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

/**
 * An unexpected server error, into PostHog error tracking. `req`: null where a service reports one without the
 * request at hand. `props`: what helps find it (operation, database code), never personal data.
 */
export function trackException(
  error: unknown,
  req: Request | null,
  distinctId?: string | null,
  props?: Record<string, string>,
) {
  const ph = client();
  if (!ph) return;
  const path = req && reportedPath(req.url);
  ph.captureException(error, distinctId ?? (req && anonymousIdOf(req)) ?? undefined, {
    ...props,
    ...(req && {
      $current_url: `${env.siteUrl.replace(/\/+$/, "")}${path}`,
      method: req.method,
      path: path!.split("?")[0],
    }),
  });
  flushLater(ph);
}

/** Values that open something or name a person: never reported. */
const PRIVATE_PARAM = /token|code|secret|key|email|phone|state|hash/i;

/**
 * Path and query as they are on the public site. The host is left out: behind the proxy `req.url` has the
 * server's internal one (https://localhost:8080). Link tokens in the path or the query are masked.
 */
export function reportedPath(url: string) {
  const { pathname, searchParams } = new URL(url);
  const path = pathname.replace(/\/(invites|email-settings)\/[^/]+/, (m, kind: string) =>
    pathname.startsWith("/api/brand/") ? m : `/${kind}/[token]`,
  );
  for (const name of [...searchParams.keys()]) if (PRIVATE_PARAM.test(name)) searchParams.delete(name);
  const query = searchParams.toString();
  return query ? `${path}?${query}` : path;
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
