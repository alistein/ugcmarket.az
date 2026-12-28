import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { promptMode, type PushEnvironment } from "./push";

const CHROME =
  "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36";
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Safari/604.1";
const MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.5 Safari/605.1.15";
const DAY = 86_400_000;
const NOW = 1_800_000_000_000;
const base: PushEnvironment = {
  hasKey: true,
  supported: true,
  permission: "default",
  userAgent: CHROME,
  touchPoints: 5,
  standalone: false,
  askedAt: null,
  installShown: false,
  now: NOW,
};
const mode = (over: Partial<PushEnvironment> = {}) => promptMode({ ...base, ...over });

describe("asking for notifications", () => {
  it("asks once in 30 days, and only when there is something to ask", () => {
    expect(mode()).toBe("prompt");
    expect(mode({ hasKey: false })).toBeNull();
    expect(mode({ supported: false, permission: null })).toBeNull();
    expect(mode({ permission: "granted" })).toBeNull();
    expect(mode({ permission: "denied" })).toBeNull();
    expect(mode({ askedAt: NOW - 29 * DAY })).toBeNull();
    expect(mode({ askedAt: NOW - 30 * DAY })).toBe("prompt");
  });

  it("never asks inside another app's browser", () => {
    expect(mode({ userAgent: `${IPHONE} Instagram 390.0.0.20.80` })).toBeNull();
    expect(mode({ userAgent: `${CHROME} Instagram 390.0.0.20.80 Android` })).toBeNull();
    expect(mode({ userAgent: CHROME.replace("Pixel 9", "Pixel 9; wv") })).toBeNull();
  });

  it("shows an iPhone or iPad how to install, once, and asks in the installed app", () => {
    const ios = { userAgent: IPHONE, supported: false, permission: null };
    expect(mode(ios)).toBe("ios-install");
    expect(mode({ ...ios, installShown: true })).toBeNull();
    expect(mode({ userAgent: IPHONE, standalone: true })).toBe("prompt");
    expect(mode({ ...ios, standalone: true })).toBeNull();
    expect(mode({ ...ios, userAgent: MAC })).toBe("ios-install");
    expect(mode({ userAgent: MAC, touchPoints: 0 })).toBe("prompt");
  });
});

describe("the service worker", () => {
  const ORIGIN = "https://ugcmarket.az";
  const load = (tabs: { url: string; visibilityState: string; focus?: () => void }[]) => {
    const on: Record<string, (e: unknown) => void> = {};
    const show = vi.fn();
    const openWindow = vi.fn();
    const self = {
      addEventListener: (name: string, fn: (e: unknown) => void) => (on[name] = fn),
      location: { origin: ORIGIN },
      clients: { matchAll: async () => tabs, openWindow, claim: vi.fn() },
      registration: { showNotification: show },
      skipWaiting: vi.fn(),
    };
    vm.runInNewContext(readFileSync("public/chat-sw.js", "utf8"), { self, URL });
    const fire = async (name: string, event: object) => {
      let work: Promise<unknown> | undefined;
      on[name]?.({ ...event, waitUntil: (p: Promise<unknown>) => (work = p) });
      await work;
    };
    return { on, show, openWindow, fire };
  };
  const payload = {
    title: "Nur Kafe",
    body: "Salam",
    url: "/az/me/messages?chat=c1",
    tag: "chat-c1",
    chat: "c1",
  };
  const event = (p: unknown) => ({ data: { json: () => p } });

  it("only shows notifications: no fetch handler", () => {
    expect(Object.keys(load([]).on).sort()).toEqual(["activate", "install", "notificationclick", "push"]);
  });

  it("stays quiet only while that chat is on screen", async () => {
    const tab = (chat: string, visibilityState: string) => ({
      url: `${ORIGIN}/az/me/messages?chat=${chat}`,
      visibilityState,
    });
    for (const [tabs, times] of [
      [[tab("c1", "visible")], 0],
      [[tab("c1", "hidden")], 1],
      [[tab("c2", "visible")], 1],
      [[tab("c2&person=c1&tab=chat", "visible")], 0],
      [[{ url: `${ORIGIN}/az/brand/applications?open=c1&tab=chat`, visibilityState: "visible" }], 0],
      [[{ url: `${ORIGIN}/az/brand/applications?open=c1`, visibilityState: "visible" }], 1],
      [[], 1],
    ] as const) {
      const sw = load([...tabs]);
      await sw.fire("push", event(payload));
      expect(sw.show).toHaveBeenCalledTimes(times);
    }
  });

  it("opens the chat, never another site, and brings an open one forward", async () => {
    const click = (data: object) => ({ notification: { close: vi.fn(), data } });
    const sw = load([]);
    await sw.fire("notificationclick", click({ url: "/az/me/messages?chat=c1", chat: "c1" }));
    expect(sw.openWindow).toHaveBeenLastCalledWith(`${ORIGIN}/az/me/messages?chat=c1`);
    await sw.fire("notificationclick", click({ url: "https://evil.com/", chat: null }));
    expect(sw.openWindow).toHaveBeenLastCalledWith(`${ORIGIN}/`);
    const focus = vi.fn();
    const open = load([{ url: `${ORIGIN}/ru/me/messages?chat=c1`, visibilityState: "hidden", focus }]);
    await open.fire("notificationclick", click({ url: "/az/me/messages?chat=c1", chat: "c1" }));
    expect(focus).toHaveBeenCalledOnce();
    expect(open.openWindow).not.toHaveBeenCalled();
  });
});
