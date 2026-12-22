import { createECDH, randomBytes } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import webpush from "web-push";

vi.mock("server-only", () => ({}));

// Keys made here, in memory: never the real ones.
const vapid = vi.hoisted(() => ({ publicKey: "", privateKey: "" }));
vi.mock("@/lib/env", () => ({
  env: {
    get vapidPublicKey() {
      return vapid.publicKey;
    },
  },
}));
vi.mock("@/server/env", () => ({
  serverEnv: {
    get vapidPrivateKey() {
      return vapid.privateKey;
    },
    vapidSubject: "mailto:test@example.com",
  },
}));

import { isGone, isPushEndpoint, pushConfigured, sendPush } from "./push";

const browser = createECDH("prime256v1");
browser.generateKeys();
const target = {
  endpoint: "https://fcm.googleapis.com/fcm/send/abc",
  p256dh: browser.getPublicKey("base64url"),
  auth: randomBytes(16).toString("base64url"),
};
const message = { title: "Nur Kafe", body: "Salam", url: "/az/me/messages?chat=1", tag: "chat-1", chat: "1" };
const on = () => Object.assign(vapid, webpush.generateVAPIDKeys());

afterEach(() => {
  vi.restoreAllMocks();
  Object.assign(vapid, { publicKey: "", privateKey: "" });
});

describe("web push", () => {
  it("posts only to the browsers' push services", () => {
    for (const url of [
      target.endpoint,
      "https://updates.push.services.mozilla.com/wpush/v2/x",
      "https://web.push.apple.com/x",
      "https://wns2-par02p.notify.windows.com/w/?token=x",
    ])
      expect(isPushEndpoint(url), url).toBe(true);
    for (const url of [
      "http://fcm.googleapis.com/x",
      "https://fcm.googleapis.com:8443/x",
      "https://fcm.googleapis.com@evil.com/x",
      "https://user:pw@fcm.googleapis.com/x",
      "https://fcm.googleapis.com.evil.com/x",
      "https://evilpush.apple.com/x",
      "https://push.apple.com.evil.com/x",
      "https://127.0.0.1/x",
      "nonsense",
    ])
      expect(isPushEndpoint(url), url).toBe(false);
  });

  it("is off without keys: nothing is sent", async () => {
    const send = vi.spyOn(webpush, "sendNotification");
    expect(pushConfigured()).toBe(false);
    expect(await sendPush(target, message, { ttl: 60 })).toMatchObject({ ok: false, gone: false });
    expect(send).not.toHaveBeenCalled();
  });

  it("encrypts and signs for the device", async () => {
    on();
    const send = vi.spyOn(webpush, "sendNotification").mockImplementation(async (sub, payload, options) => {
      // The library's own request, built but not sent.
      const r = webpush.generateRequestDetails(sub, payload ?? "", options);
      expect(r.endpoint).toBe(target.endpoint);
      expect(r.headers).toMatchObject({ TTL: 90, Topic: "abc", Urgency: "high" });
      expect(r.headers.Authorization).toMatch(/^vapid t=/);
      expect(String(r.body)).not.toContain("Salam");
      return { statusCode: 201, body: "", headers: {} };
    });
    expect(await sendPush(target, message, { ttl: 90.7, topic: "abc" })).toEqual({ ok: true });
    expect(send).toHaveBeenCalledOnce();
  });

  it("says which devices are gone, and never the endpoint", async () => {
    on();
    vi.spyOn(webpush, "sendNotification").mockRejectedValue(
      Object.assign(new Error(target.endpoint), { statusCode: 410 }),
    );
    expect(await sendPush(target, message, { ttl: 60 })).toEqual({
      ok: false,
      gone: true,
      error: "push service 410",
    });
    expect([404, 410, 429, 500, undefined].map(isGone)).toEqual([true, true, false, false, false]);
  });
});
