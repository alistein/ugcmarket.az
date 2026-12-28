import "server-only";
import webpush from "web-push";
import { env } from "@/lib/env";
import { serverEnv } from "@/server/env";

/**
 * Web Push: a thin wrapper over `web-push` (VAPID and payload encryption), like the admin panel's
 * `server/lib/push.ts`. Configured only when both keys and the subject are set; otherwise nothing is sent.
 */

export type PushTarget = { endpoint: string; p256dh: string; auth: string };

/** What the service worker gets (`public/chat-sw.js` reads exactly these fields). */
export type PushMessage = {
  title: string;
  body: string;
  /** Path opened on tap. */
  url: string;
  /** The same tag replaces the last notification instead of stacking: one per chat. */
  tag: string;
  /** The chat it is about: not shown while that chat is on screen. */
  chat: string;
};

export type PushOutcome = { ok: true } | { ok: false; gone: boolean; error: string };

export const pushConfigured = () =>
  Boolean(env.vapidPublicKey && serverEnv.vapidPrivateKey && serverEnv.vapidSubject);

/** The browsers' push services. The endpoint comes from the client, and the server posts to it. */
const HOSTS = ["fcm.googleapis.com", "updates.push.services.mozilla.com"];
const HOST_SUFFIXES = [".push.apple.com", ".notify.windows.com"];

/** True for an https URL of a known push service, on the default port, with no credentials in it. */
export function isPushEndpoint(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.port || url.username || url.password) return false;
  return HOSTS.includes(url.hostname) || HOST_SUFFIXES.some((s) => url.hostname.endsWith(s));
}

/** 404 and 410: the device is gone (permission taken back, browser data cleared). Delete it. */
export const isGone = (status: number | undefined) => status === 404 || status === 410;

/**
 * One message to one device. Never throws; the error text has no endpoint or key in it.
 * `topic`: a phone that was offline gets only the last one of the same topic. `ttl`: seconds to keep trying.
 */
export async function sendPush(
  target: PushTarget,
  message: PushMessage,
  opts: { ttl: number; topic?: string },
): Promise<PushOutcome> {
  if (!pushConfigured()) return { ok: false, gone: false, error: "push not configured" };
  if (!isPushEndpoint(target.endpoint)) return { ok: false, gone: true, error: "not a push service" };
  try {
    await webpush.sendNotification(
      { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
      JSON.stringify(message),
      {
        vapidDetails: {
          subject: serverEnv.vapidSubject,
          publicKey: env.vapidPublicKey,
          privateKey: serverEnv.vapidPrivateKey,
        },
        TTL: Math.max(0, Math.floor(opts.ttl)),
        urgency: "high",
        ...(opts.topic && { topic: opts.topic }),
        timeout: 8000,
      },
    );
    return { ok: true };
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    return { ok: false, gone: isGone(status), error: status ? `push service ${status}` : "push send failed" };
  }
}
