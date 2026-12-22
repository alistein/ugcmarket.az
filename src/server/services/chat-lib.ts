import type { ChatMessage, ChatSide, ChatSummary, ReplyTime } from "@/schemas/chat";
import type { Database } from "@/types/database";
import { errors } from "@/server/http/errors";

/** The chat's rules without the database, for `chats.ts`. */

export type InboxRow = Database["public"]["Functions"]["chat_inbox"]["Returns"][number];

/** What a message's row holds; `sender_id` only when the brand's side reads it. */
export type MessageRow = {
  id: number;
  kind: string;
  side: string;
  text: string;
  created_at: string;
  sender_id?: string | null;
};

/** One format for every date: seen marks compare them as text. */
const iso = (d: string) => new Date(d).toISOString();

/** "Nigar" of "Nigar Əliyeva": all the team sees of a colleague in a chat. */
export const colleagueName = (fullName: string | null | undefined) =>
  fullName?.trim().split(/\s+/)[0] || undefined;

/** Shown from 5 answered chats: an hour, a few hours, one working day (11 h). Slower is never shown. */
export function replyTime(chats: number, minutes: number | null): ReplyTime {
  if (chats < 5 || minutes === null || minutes > 660) return null;
  return minutes <= 60 ? "hour" : minutes <= 240 ? "hours" : "day";
}

/** `viewer`: only the brand's side gets the name of the colleague who wrote. */
export function toMessage(row: MessageRow, viewer: ChatSide, author?: string | null): ChatMessage {
  const name = viewer === "brand" && row.side === "brand" ? colleagueName(author) : undefined;
  return {
    id: String(row.id),
    kind: row.kind as ChatMessage["kind"],
    side: row.side as ChatSide,
    text: row.text,
    ...(name && { author: name }),
    created_at: iso(row.created_at),
  };
}

/** What the creator wrote when applying, as the chat's first message. Nothing written: nothing to show. */
export function applicationMessage(row: InboxRow): ChatMessage | null {
  const text = row.applied_text?.trim();
  if (!text) return null;
  return {
    id: "applied",
    kind: "text",
    side: "creator",
    text,
    application: true,
    created_at: iso(row.applied_at),
  };
}

export function toSummary(row: InboxRow, side: ChatSide): ChatSummary {
  const last =
    row.last_id !== null && row.last_kind && row.last_side && row.last_at
      ? toMessage(
          {
            id: row.last_id,
            kind: row.last_kind,
            side: row.last_side,
            text: row.last_text ?? "",
            created_at: row.last_at,
          },
          side,
          row.last_author,
        )
      : applicationMessage(row);
  return {
    id: row.application_id,
    name: row.name,
    avatar_url: row.avatar_url,
    listing: {
      application_id: row.application_id,
      result: row.result as ChatSummary["listing"]["result"],
      post_url: row.post_url,
      id: row.campaign_id,
      title: row.title ?? "",
      compensation_type: row.compensation_type,
      // On a "bid" listing the pay is what this creator asked for. Both sides know it, nobody else sees it.
      compensation_value: row.compensation_type === "bid" ? row.bid_amount : row.compensation_value,
      currency: row.currency,
      gift_type: row.gift_type,
      deliverables: Array.isArray(row.deliverables)
        ? (row.deliverables as ChatSummary["listing"]["deliverables"])
        : [],
      deadline: row.deadline,
    },
    instagram: row.instagram?.replace(/^@/, "").trim() || null,
    reply_time: replyTime(row.reply_chats, row.reply_minutes),
    unread: row.unread,
    other_read_at: row.other_read_at && iso(row.other_read_at),
    closed: row.closed,
    ...(side === "creator" ? { waiting: !row.opened && !row.closed } : { can_ask_video: row.can_ask_video }),
    messages: last ? [last] : [],
  };
}

const REFUSALS = ["chat_closed", "chat_waiting", "chat_too_fast", "chat_too_many", "chat_asked"];

/** A refusal raised by the chat's SQL functions, as the API's error. Anything else: null. */
export function chatRefusal(e: { code?: string; message?: string } | null) {
  if (e?.code !== "P0001") return null;
  if (e.message === "chat_not_found") return errors.notFound("chat");
  return e.message && REFUSALS.includes(e.message) ? errors.conflict(e.message) : null;
}

/** Characters Postgres cannot store (a zero byte, half an emoji) would fail the whole message. */
export const storable = (text: string) => text.replace(/\0|\p{Cs}/gu, "").trim();
