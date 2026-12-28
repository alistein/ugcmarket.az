import type { ChatDetail, ChatInbox, ChatMessage, ChatSide, ChatSummary } from "./types";

/**
 * One chat in the query cache: the server's answer, plus where to continue from.
 */
export type CachedChat = ChatDetail & {
  /**
   * The newest id a GET returned; the next one asks only for what is after it. Never moved by the answer to
   * a sent message: the other side may have written just before it, and that one is still to be fetched.
   */
  cursor?: string;
  /** Message id → the `client_id` it was sent with, for the ones sent from this tab. */
  sent?: Record<string, string>;
};

/** A message on its way to the server, or one that did not get there. */
export type Outgoing = {
  chat_id: string;
  client_id: string;
  text: string;
  /** The newest message this side had when it was written. */
  after: string;
  created_at: string;
};
export type OutboxItem = Outgoing & { failed: boolean };

const isNumeric = (id: string) => /^\d+$/.test(id);

/** Ids are growing numbers as text, too long for a JS number; "applied" is older than all of them. */
export function compareIds(a: string, b: string): number {
  const x = isNumeric(a) ? a : "";
  const y = isNumeric(b) ? b : "";
  return x.length - y.length || (x < y ? -1 : x > y ? 1 : 0);
}

/** The newest numbered message; undefined when there is only the application's own one. */
export const lastId = (messages: ChatMessage[]) => messages.findLast((m) => isNumeric(m.id))?.id;

/** Each message once, in the order of their ids. The later list wins. */
export function union(a: ChatMessage[], b: ChatMessage[]): ChatMessage[] {
  const byId = new Map([...a, ...b].map((m) => [m.id, m]));
  return [...byId.values()].sort((x, y) => compareIds(x.id, y.id));
}

/** A GET's answer (everything, or only what came after the cursor) on top of what is here. */
export function mergeChat(prev: CachedChat | undefined, got: ChatDetail): CachedChat {
  return {
    ...got,
    messages: union(prev?.messages ?? [], got.messages),
    cursor: lastId(got.messages) ?? prev?.cursor,
    sent: prev?.sent,
  };
}

/** Unread after sending `mine`: the other side's words that came after what the writer had on screen stay so. */
export const unreadAfter = (chat: CachedChat, mine: Pick<Outgoing, "after">, side: ChatSide): number =>
  chat.messages.some((m) => m.side !== side && compareIds(m.id, mine.after) > 0) ? chat.unread : 0;

/** The server's answer to a sent message. */
export function addSent(chat: CachedChat, m: ChatMessage, clientId?: string): CachedChat {
  return {
    ...chat,
    messages: union(chat.messages, [m]),
    ...(clientId && { sent: { ...chat.sent, [m.id]: clientId } }),
  };
}

/**
 * What to show under the messages: everything on its way or failed, without what is up there already. A poll
 * can bring a message before its own answer comes, or after that answer got lost: then it did arrive.
 */
export function pendingOutbox(
  chat: Pick<CachedChat, "messages" | "sent">,
  outbox: OutboxItem[],
  side: ChatSide,
): OutboxItem[] {
  const taken = new Set<string>();
  return outbox.filter((o) => {
    const there = chat.messages.find((m) => {
      if (m.side !== side || m.kind !== "text" || m.application || taken.has(m.id)) return false;
      const by = chat.sent?.[m.id];
      return by ? by === o.client_id : m.text === o.text && compareIds(m.id, o.after) > 0;
    });
    if (there) taken.add(there.id);
    return !there;
  });
}

const newest = (c: ChatSummary) => Date.parse(c.messages.at(-1)?.created_at ?? "") || 0;

const sameRow = (a: ChatSummary, b: ChatSummary) =>
  (Object.keys(a) as (keyof ChatSummary)[]).every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));

/** The open chat is fresher than the list: its row follows, so the last words and the count agree. */
export function patchInbox(inbox: ChatInbox | undefined, chat: CachedChat): ChatInbox | undefined {
  if (!inbox?.enabled || !chat.exists) return inbox;
  const row: ChatSummary = { ...chat, messages: chat.messages.slice(-1) };
  const known = inbox.chats.find((c) => c.id === chat.id);
  // Nothing new: the same list, so nothing renders again every few seconds.
  if (known && sameRow(known, row)) return inbox;
  const chats = known ? inbox.chats.map((c) => (c.id === chat.id ? row : c)) : [row, ...inbox.chats];
  return { ...inbox, chats: chats.sort((a, b) => newest(b) - newest(a)) };
}

/** Chats with something unread: the number on the navigation. */
export const unreadChats = (inbox: ChatInbox) => inbox.chats.filter((c) => c.unread > 0).length;
