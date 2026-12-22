import { describe, expect, it } from "vitest";
import { linkify } from "./linkify";
import {
  addSent,
  type CachedChat,
  compareIds,
  mergeChat,
  type OutboxItem,
  patchInbox,
  pendingOutbox,
  unreadAfter,
} from "./merge";
import type { ChatDetail, ChatMessage } from "./types";

const msg = (id: string, p: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  kind: "text",
  side: "brand",
  text: `m${id}`,
  created_at: `2026-12-22T10:00:${id.padStart(2, "0").slice(-2)}.000Z`,
  ...p,
});
const applied: ChatMessage = { ...msg("0"), id: "applied", side: "creator", application: true };
const detail = (messages: ChatMessage[], p: Partial<ChatDetail> = {}) =>
  ({ id: "a", exists: true, unread: 0, messages, ...p }) as ChatDetail;
const out = (client_id: string, text: string, after: string, failed = false): OutboxItem => ({
  chat_id: "a",
  client_id,
  text,
  after,
  failed,
  created_at: "2026-12-22T10:00:00.000Z",
});
const ids = (c: CachedChat) => c.messages.map((m) => m.id);

describe("chat merging", () => {
  it("orders ids as numbers, the application first", () => {
    expect(["10", "9", "applied", "900719925474099312", "900719925474099311"].sort(compareIds)).toEqual([
      "applied",
      "9",
      "10",
      "900719925474099311",
      "900719925474099312",
    ]);
  });

  it("does not skip what the other side wrote just before a sent message", () => {
    let chat = mergeChat(undefined, detail([applied, msg("9")]));
    chat = addSent(chat, msg("11"), "x");
    expect(chat.cursor).toBe("9");
    chat = mergeChat(chat, detail([msg("10", { side: "creator" }), msg("11")]));
    expect(ids(chat)).toEqual(["applied", "9", "10", "11"]);
    expect(chat.cursor).toBe("11");
  });

  it("a message that waited does not make the other side's newer words read", () => {
    const chat = mergeChat(undefined, detail([msg("9"), msg("10")], { unread: 1 }));
    expect(unreadAfter(chat, out("x", "ok", "9"), "creator")).toBe(1);
    expect(unreadAfter(chat, out("x", "ok", "10"), "creator")).toBe(0);
  });

  it("leaves the list as it is when the open chat's row says the same", () => {
    const chat = mergeChat(undefined, detail([msg("9")]));
    const inbox = patchInbox({ enabled: true, chats: [] }, chat)!;
    expect(patchInbox(inbox, mergeChat(chat, detail([])))).toBe(inbox);
    expect(patchInbox(inbox, mergeChat(chat, detail([msg("10")])))).not.toBe(inbox);
  });

  it("keeps everything when nothing is new, and takes the new state", () => {
    const chat = mergeChat(mergeChat(undefined, detail([applied, msg("9")])), detail([], { closed: true }));
    expect(ids(chat)).toEqual(["applied", "9"]);
    expect(chat.cursor).toBe("9");
    expect(chat.closed).toBe(true);
  });

  it("shows a message once when the poll is faster than its answer", () => {
    const chat = mergeChat(undefined, detail([msg("9"), msg("10", { text: "ok" })]));
    expect(pendingOutbox(chat, [out("x", "ok", "9", true)], "brand")).toEqual([]);
    // Written before: another message with the same words.
    expect(pendingOutbox(chat, [out("x", "ok", "10")], "brand")).toHaveLength(1);
    expect(pendingOutbox(chat, [out("x", "ok", "9")], "creator")).toHaveLength(1);
  });

  it("never hides a second message with the same words", () => {
    const seen = mergeChat(undefined, detail([msg("9"), msg("10", { text: "ok" })]));
    expect(
      pendingOutbox(seen, [out("x", "ok", "9"), out("y", "ok", "9")], "brand").map((o) => o.client_id),
    ).toEqual(["y"]);
    const answered = addSent(mergeChat(undefined, detail([msg("9")])), msg("10", { text: "ok" }), "x");
    expect(pendingOutbox(answered, [out("y", "ok", "9", true)], "brand")).toHaveLength(1);
  });

  it("moves the chat's row in the list, and adds a new one", () => {
    const row = (id: string, m: ChatMessage) => ({ ...detail([m]), id });
    const inbox = { enabled: true, chats: [row("b", msg("8")), row("a", msg("7"))] };
    const chat = mergeChat(undefined, detail([msg("7"), msg("9")]));
    const next = patchInbox(inbox, chat)!;
    expect(next.chats.map((c) => c.id)).toEqual(["a", "b"]);
    expect(next.chats[0]!.messages.map((m) => m.id)).toEqual(["9"]);
    expect(patchInbox({ enabled: true, chats: [] }, chat)!.chats).toHaveLength(1);
    expect(patchInbox({ enabled: true, chats: [] }, { ...chat, exists: false })!.chats).toHaveLength(0);
  });
});

describe("linkify", () => {
  it("links http and www, without the sentence's punctuation", () => {
    expect(linkify("Bax: https://x.az/a?b=1, sonra www.y.az.")).toEqual([
      { text: "Bax: " },
      { text: "https://x.az/a?b=1", href: "https://x.az/a?b=1" },
      { text: ", sonra " },
      { text: "www.y.az", href: "https://www.y.az" },
      { text: "." },
    ]);
  });
  it("leaves everything else alone", () => {
    for (const s of ["javascript:alert(1)", "saat 10.30", "http://", "a@b.az"])
      expect(linkify(s)).toEqual([{ text: s }]);
  });
  it("keeps brackets that belong to the link", () => {
    expect(linkify("(https://x.az/a_(b))")[1]!.href).toBe("https://x.az/a_(b)");
  });
});
