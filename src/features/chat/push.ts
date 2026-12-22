"use client";

import { useLocale } from "next-intl";
import posthog from "posthog-js";
import { useCallback, useState } from "react";
import { api } from "@/lib/api-client";
import { env } from "@/lib/env";
import type { PushSubscriptionInput, PushSubscriptionRemove } from "@/schemas/chat";

/**
 * Web Push for chat messages on this device (spec "UGCMarket Chat: v1", D10). The worker is
 * `public/chat-sw.js`; the server side is `src/server/services/push-subscriptions.ts`.
 *
 * - `usePushPrompt()`: the question after a sent message. Asked at most once in 30 days, never in an
 *   in-app browser; on an iPhone, where push needs the Home Screen app, it shows how to install, once.
 * - `syncPushDevice(userId)`: on every page load, this device belongs to whoever is signed in (AuthSync).
 * - `forgetPushDevice()`: before signing out, so the next person does not get the last one's messages.
 *
 * Without a VAPID key nothing here does anything.
 */

type PushLocale = PushSubscriptionInput["locale"];
export type PushPromptMode = "prompt" | "ios-install";

const WORKER = "/chat-sw.js";
const ASKED_KEY = "chat.push.asked";
const INSTALL_KEY = "chat.push.install";
const SAVED_KEY = "chat.push.saved";
const DAY = 86_400_000;
const ASK_AGAIN_MS = 30 * DAY;

// ── What this browser can do ────────────────────────────────────────────────

export type PushEnvironment = {
  hasKey: boolean;
  supported: boolean;
  permission: NotificationPermission | null;
  userAgent: string;
  touchPoints: number;
  standalone: boolean;
  /** When the question was last shown (ms), and whether the iPhone steps ever were. */
  askedAt: number | null;
  installShown: boolean;
  now: number;
};

/** Browsers inside other apps: no push there, and nothing they save lasts. */
const IN_APP =
  /Instagram|FBAN|FBAV|FB_IAB|Messenger|BytedanceWebview|musical_ly|TikTok|Line\/|Telegram|; wv\)/i;

/** What to show after a sent message, or null (D10). */
export function promptMode(e: PushEnvironment): PushPromptMode | null {
  if (!e.hasKey || IN_APP.test(e.userAgent)) return null;
  // An iPad says it is a Mac, but a Mac has no touch screen.
  const ios = /iPhone|iPad|iPod/.test(e.userAgent) || (/Macintosh/.test(e.userAgent) && e.touchPoints > 1);
  if (ios && !e.standalone) return e.installShown ? null : "ios-install";
  if (!e.supported || e.permission !== "default") return null;
  if (e.askedAt !== null && e.now - e.askedAt < ASK_AGAIN_MS) return null;
  return "prompt";
}

const supported = () =>
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Private mode: asked again next time, nothing else changes.
  }
}

function environment(): PushEnvironment {
  const ok = supported();
  const asked = Number(read(ASKED_KEY));
  return {
    hasKey: !!env.vapidPublicKey,
    supported: ok,
    permission: ok ? Notification.permission : null,
    userAgent: navigator.userAgent,
    touchPoints: navigator.maxTouchPoints ?? 0,
    standalone:
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    askedAt: asked > 0 ? asked : null,
    installShown: read(INSTALL_KEY) !== null,
    now: Date.now(),
  };
}

// ── The device's subscription ───────────────────────────────────────────────

/** The base64url VAPID key as the bytes PushManager.subscribe expects. */
function keyBytes(base64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(base64.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const sameKey = (a: ArrayBuffer | null, b: Uint8Array) => {
  if (!a) return false;
  const x = new Uint8Array(a);
  return x.length === b.length && x.every((v, i) => v === b[i]);
};

async function current(): Promise<PushSubscription | null> {
  // getRegistration, not `ready`: without a worker `ready` never resolves.
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
}

async function subscribe(): Promise<PushSubscription> {
  await navigator.serviceWorker.register(WORKER);
  const reg = await navigator.serviceWorker.ready;
  const key = keyBytes(env.vapidPublicKey);
  const old = await reg.pushManager.getSubscription();
  if (old && sameKey(old.options.applicationServerKey, key)) return old;
  // Made with an earlier VAPID key: the server can no longer send to it.
  await old?.unsubscribe();
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
}

async function save(sub: PushSubscription, locale: PushLocale) {
  const { endpoint, keys } = sub.toJSON();
  if (!endpoint || !keys?.p256dh || !keys.auth) throw new Error("push subscription without keys");
  const body: PushSubscriptionInput = {
    endpoint,
    keys: { p256dh: keys.p256dh, auth: keys.auth },
    locale,
  };
  const { saved } = await api<{ saved: boolean }>("/push/subscription", { method: "POST", json: body });
  if (!saved) throw new Error("push subscription not saved");
}

const pageLocale = (): PushLocale => {
  const lang = document.documentElement.lang;
  return lang === "ru" || lang === "en" ? lang : "az";
};

/**
 * Called once per page load with the signed-in person (AuthSync). Notifications allowed here earlier:
 * the device is registered to them, whoever had it before. Signed out without the button (the session
 * ended): the device stops getting pushes. The server hears about it on a change and once a day.
 * Never throws.
 */
export async function syncPushDevice(userId: string | null): Promise<void> {
  if (!env.vapidPublicKey || !supported() || Notification.permission !== "granted") return;
  try {
    if (!userId) {
      write(SAVED_KEY, null);
      await (await current())?.unsubscribe();
      return;
    }
    const sub = await subscribe();
    const locale = pageLocale();
    const mark = [userId, locale, Math.floor(Date.now() / DAY), sub.endpoint].join("|");
    if (read(SAVED_KEY) === mark) return;
    await save(sub, locale);
    write(SAVED_KEY, mark);
  } catch {
    // Tried again on the next page load.
  }
}

/**
 * Before signing out, while the session still works: removes this device on the server and in the browser.
 * Signing in again on it turns push back on (the permission stays). Never throws, at most 3 seconds.
 */
export async function forgetPushDevice(): Promise<void> {
  if (!supported()) return;
  write(SAVED_KEY, null);
  const work = (async () => {
    const sub = await current();
    if (!sub) return;
    const body: PushSubscriptionRemove = { endpoint: sub.endpoint };
    await Promise.allSettled([
      // The browser's part is enough on its own: the push service then answers "gone" and the row goes.
      sub.unsubscribe(),
      api<void>("/push/subscription", { method: "DELETE", json: body, keepalive: true }),
    ]);
  })().catch(() => {});
  await Promise.race([work, new Promise((r) => setTimeout(r, 3000))]);
}

// ── The question ────────────────────────────────────────────────────────────

type Answer = "granted" | "denied" | "later" | "ios_install";

/** Side and answer only (D16). */
function answered(answer: Answer) {
  if (!posthog.__loaded) return;
  posthog.capture("chat_push_answered", {
    answer,
    side: /^\/(az|ru|en)\/brand(\/|$)/.test(window.location.pathname) ? "brand" : "creator",
  });
}

export function usePushPrompt(): {
  open: boolean;
  /** After a sent message: opens the question if it may be asked now. */
  ask: () => void;
  /** Straight from the tap (iPhone shows its own dialog only then). */
  allow: () => Promise<"granted" | "denied">;
  later: () => void;
  /** "ios-install": show how to add the site to the Home Screen; there is nothing to allow yet. */
  mode: PushPromptMode;
} {
  const locale = useLocale() as PushLocale;
  const [state, setState] = useState<{ open: boolean; mode: PushPromptMode }>({
    open: false,
    mode: "prompt",
  });
  const close = useCallback(() => setState((s) => ({ ...s, open: false })), []);

  const ask = useCallback(() => {
    const mode = promptMode(environment());
    if (!mode) return;
    // Remembered when shown: leaving without an answer counts as "later".
    write(mode === "prompt" ? ASKED_KEY : INSTALL_KEY, String(Date.now()));
    setState({ open: true, mode });
  }, []);

  const { mode } = state;
  const later = useCallback(() => {
    close();
    answered(mode === "ios-install" ? "ios_install" : "later");
  }, [close, mode]);

  const allow = useCallback(async () => {
    if (mode === "ios-install" || !supported()) {
      later();
      return "denied" as const;
    }
    // The permission first, before any other await.
    const permission = await Notification.requestPermission().catch(() => "denied" as const);
    close();
    let on = permission === "granted";
    if (on) {
      try {
        await save(await subscribe(), locale);
      } catch {
        // Some browsers allow notifications but have no push service: nothing would arrive.
        on = false;
      }
    }
    const result = on ? ("granted" as const) : ("denied" as const);
    answered(result);
    return result;
  }, [mode, locale, close, later]);

  return { open: state.open, ask, allow, later, mode };
}
