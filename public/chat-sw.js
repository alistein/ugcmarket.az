/**
 * UGCMarket's service worker: chat notifications only (src/features/chat/push.ts registers it when
 * somebody allows them). It has no fetch handler and caches nothing, so it never changes how pages load.
 * The payload is PushMessage in src/server/push.ts: { title, body, url, tag, chat }.
 */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

const UA = self.navigator?.userAgent ?? "";
const SAFARI = /AppleWebKit/.test(UA) && !/Chrome|Chromium/.test(UA);
const windows = () => self.clients.matchAll({ type: "window", includeUncontrolled: true });
/** The chat a page shows: `chat`, or the brand's applicant sheet on its chat tab (chat-provider.tsx). */
const chatOf = (url) => {
  const q = new URL(url).searchParams;
  return q.get("tab") === "chat" ? (q.get("person") ?? q.get("open")) : q.get("chat");
};

/** Only a page of this site, whatever the payload says. */
function ownUrl(url) {
  try {
    const u = new URL(url, self.location.origin);
    if (u.origin === self.location.origin) return u.href;
  } catch {
    // Not a URL: the home page.
  }
  return self.location.origin + "/";
}

self.addEventListener("push", (event) => {
  let p = {};
  try {
    p = event.data?.json() ?? {};
  } catch {
    // Not ours to read: shown with the defaults below.
  }
  event.waitUntil(
    (async () => {
      // The chat is on screen: the message is already there. Safari takes the permission back after a few
      // pushes that show nothing, so there it is shown without a sound and closed at once.
      const onScreen =
        !!p.chat &&
        (await windows()).some((w) => w.visibilityState === "visible" && chatOf(w.url) === p.chat);
      if (onScreen && !SAFARI) return;
      const tag = typeof p.tag === "string" ? p.tag : "chat";
      await self.registration.showNotification(typeof p.title === "string" ? p.title : "UGCMarket", {
        body: typeof p.body === "string" ? p.body : "",
        tag,
        // One per chat, and each new message still makes a sound.
        renotify: !onScreen,
        silent: onScreen,
        icon: "/brand/app-icon-1024.png",
        data: { url: ownUrl(p.url), chat: p.chat ?? null },
      });
      if (onScreen) for (const n of await self.registration.getNotifications({ tag })) n.close();
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { url, chat } = event.notification.data ?? {};
  event.waitUntil(
    (async () => {
      // A tab with this chat open comes forward. Any other tab is left as it is: it may hold unsaved text.
      const open = chat && (await windows()).find((w) => chatOf(w.url) === chat);
      if (open) await open.focus();
      else await self.clients.openWindow(ownUrl(url));
    })(),
  );
});
