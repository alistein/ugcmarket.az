import "server-only";
import { getTranslations } from "next-intl/server";
import { after } from "next/server";
import type { ApplicationResult } from "@/schemas";
import type {
  ChatDetail,
  ChatInbox,
  ChatMessage,
  ChatMessageInput,
  ChatReadInput,
  ChatReportInput,
  ChatSide,
} from "@/schemas/chat";
import { track } from "@/server/analytics";
import type { SessionUser } from "@/server/auth";
import { missing } from "@/server/db/missing";
import { createAdminClient, createUserClient } from "@/server/db/supabase";
import { firstName } from "@/server/emails/application-result";
import { toEmailLang } from "@/server/emails/shell";
import { errors } from "@/server/http/errors";
import { hiddenAmong, isHidden } from "./application-visibility";
import { findMembership } from "./brands";
import {
  applicationMessage,
  chatRefusal,
  type InboxRow,
  type MessageRow,
  storable,
  toMessage,
  toSummary,
} from "./chat-lib";
import { notifyChatMessage } from "./chat-notifications";
import { memberNames } from "./people";

/**
 * Chat between a brand and a creator (wiki decisions/chat). One per application, with the application's id.
 * Reading and writing go through the SQL functions of 20261229100000_chat.sql and 20261229100100_chat_inbox.sql
 * with the service role, always after `myChat` found the chat with the person's own client (RLS). Sender ids
 * and the team's names never reach the creator.
 */

/** Newest messages of a long chat; older ones are not shown. */
const PAGE = 500;

type Owner = { side: ChatSide; id: string };

/** The brand or creator the person speaks for. An admin account: whichever it has. null: neither. */
async function findOwner(user: SessionUser): Promise<Owner | null> {
  if (user.role !== "creator") {
    const membership = await findMembership(user);
    if (membership) return { side: "brand", id: membership.brand_id };
    if (user.role === "brand") return null;
  }
  const supabase = await createUserClient();
  const { data, error } = await supabase
    .from("creators")
    .select("id")
    .eq("profile_id", user.id)
    .maybeSingle();
  if (error) throw error;
  return data && { side: "creator", id: data.id };
}

/**
 * The person's side of this chat, or 404. A brand gets in with an application to one of its listings, chat or
 * not (its first message opens it), while it still sees that creator (application-visibility.ts); a creator only
 * once the chat is there.
 */
async function myChat(user: SessionUser, id: string): Promise<Owner> {
  const owner = await findOwner(user);
  if (!owner) throw errors.notFound("chat");
  const supabase = await createUserClient();
  if (owner.side === "creator") {
    const { data, error } = await supabase
      .from("chats")
      .select("application_id")
      .eq("application_id", id)
      .eq("creator_id", owner.id)
      .maybeSingle();
    if (error && !missing(error)) throw error;
    if (!data) throw errors.notFound("chat");
    return owner;
  }
  const { data, error } = await supabase
    .from("applications")
    .select(
      "id, result, campaign:campaigns!inner(brand_id, status, deadline), review:application_reviews(status)",
    )
    .eq("id", id)
    .eq("campaign.brand_id", owner.id)
    .maybeSingle();
  if (error && !missing(error)) throw error;
  if (!data || isHidden(data)) throw errors.notFound("chat");
  return owner;
}

/** Only an approved brand can write (also for asking for the video). */
async function assertCanWrite(owner: Owner) {
  if (owner.side !== "brand") return;
  const supabase = await createUserClient();
  const { data, error } = await supabase
    .from("brands")
    .select("review_status")
    .eq("id", owner.id)
    .maybeSingle();
  if (error) throw error;
  if (data?.review_status !== "approved") throw errors.forbidden();
}

const readInbox = (owner: Owner, application?: string) =>
  createAdminClient().rpc("chat_inbox", {
    p_side: owner.side,
    p_owner: owner.id,
    ...(application && { p_application: application }),
  });

/** The top of one chat, fresh. The caller went through `myChat`. */
async function readSummary(owner: Owner, id: string): Promise<InboxRow> {
  const { data, error } = await readInbox(owner, id);
  if (error && !missing(error)) throw error;
  const row = data?.[0];
  if (!row) throw errors.notFound("chat");
  return row;
}

/** Every chat of the person's side, newest first, each with its last message only. */
export async function listChats(user: SessionUser): Promise<ChatInbox> {
  const owner = await findOwner(user);
  // No profile or brand yet. Whether the tables are there is still asked: `enabled` hides the whole feature.
  const { data, error } = await readInbox(
    owner ?? { side: "creator", id: "00000000-0000-0000-0000-000000000000" },
  );
  if (missing(error)) return { enabled: false, chats: [] };
  if (error) throw error;
  if (!owner) return { enabled: true, chats: [] };
  // The brand no longer sees creators it did not accept once the listing is over.
  const hidden =
    owner.side === "brand"
      ? await hiddenAmong(data.filter((r) => r.result !== "accepted").map((r) => r.application_id))
      : new Set<string>();
  return {
    enabled: true,
    chats: data.filter((r) => !hidden.has(r.application_id)).map((row) => toSummary(row, owner.side)),
  };
}

/**
 * One chat: the newest messages with the application's own message first, or only those after `after` (an open
 * chat asks every few seconds). The rest of the answer is always fresh.
 */
export async function getChat(user: SessionUser, id: string, afterId?: string): Promise<ChatDetail> {
  const owner = await myChat(user, id);
  const [row, messages] = await Promise.all([readSummary(owner, id), readMessages(owner.side, id, afterId)]);
  const expired = owner.side === "creator" && row.result === "declined" && (await isExpired(id));
  const applied = afterId === undefined ? applicationMessage(row) : null;
  return {
    ...toSummary(row, owner.side),
    ...(expired && { expired }),
    messages: applied ? [applied, ...messages] : messages,
    exists: row.chat_exists,
  };
}

/** Declined because the listing ended with no decision. The creator's own application (RLS). */
async function isExpired(id: string) {
  const supabase = await createUserClient();
  const { data, error } = await supabase
    .from("applications")
    .select("result_reason")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data?.result_reason === "expired";
}

async function readMessages(side: ChatSide, id: string, afterId?: string): Promise<ChatMessage[]> {
  const rows = await readMessageRows(side, id, afterId);
  const names = await authorNames(side, rows);
  return rows.map((m) => toMessage(m, side, m.sender_id && names.get(m.sender_id)));
}

const FIELDS = "id, kind, side, text, created_at";

async function readMessageRows(side: ChatSide, id: string, afterId?: string): Promise<MessageRow[]> {
  // `sender_id` is granted to nobody but the service role; for a creator it is not even asked for.
  const query =
    side === "brand"
      ? createAdminClient().from("chat_messages").select(`${FIELDS}, sender_id`)
      : (await createUserClient()).from("chat_messages").select(FIELDS);
  const mine = query.eq("chat_id", id);
  const { data, error } =
    afterId === undefined
      ? await mine.order("id", { ascending: false }).limit(PAGE)
      : await mine.gt("id", afterId).order("id").limit(PAGE);
  if (error && !missing(error)) throw error;
  const rows = (data ?? []) as MessageRow[];
  return afterId === undefined ? rows.reverse() : rows;
}

/** Names of the brand's people who wrote these messages; a creator's side reads none. */
async function authorNames(side: ChatSide, rows: MessageRow[]) {
  if (side !== "brand") return new Map<string, string | null>();
  const ids = rows.flatMap((m) => (m.side === "brand" && m.sender_id ? [m.sender_id] : []));
  return memberNames([...new Set(ids)]);
}

/** Writes one message and tells the other side. `client`: the browser's id, so a retry writes nothing new. */
async function post(
  user: SessionUser,
  owner: Owner,
  id: string,
  message: { kind: "text" | "video_request"; text?: string; client?: string; seen?: string },
): Promise<ChatMessage> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("chat_post", {
    p_application: id,
    p_side: owner.side,
    p_sender: user.id,
    p_kind: message.kind,
    p_text: message.text,
    p_client: message.client,
    p_seen: message.seen === undefined ? undefined : Number(message.seen),
  });
  let row: MessageRow | null = data;
  if (error) {
    if (missing(error)) throw errors.notFound("chat");
    // The same message sent twice at once: the other request wrote it, and told the other side.
    if (error.code === "23505" && message.client) row = await sentBefore(owner.side, id, message.client);
    if (!row) throw chatRefusal(error) ?? error;
  } else {
    const messageId = data.id;
    if (message.kind === "text")
      await track(user.id, "chat_message_sent", { application_id: id, side: owner.side });
    after(() => notifyChatMessage(id, messageId));
  }
  const names = await authorNames(owner.side, [row!]);
  return toMessage(row!, owner.side, names.get(user.id));
}

async function sentBefore(side: ChatSide, id: string, client: string): Promise<MessageRow | null> {
  const { data, error } = await createAdminClient()
    .from("chat_messages")
    .select(`${FIELDS}, sender_id`)
    .eq("chat_id", id)
    .eq("client_id", client)
    .eq("side", side)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function sendChatMessage(user: SessionUser, id: string, input: ChatMessageInput) {
  const owner = await myChat(user, id);
  await assertCanWrite(owner);
  const text = storable(input.text);
  if (!text) throw errors.validation({ formErrors: [], fieldErrors: { text: ["validation.required"] } });
  return post(user, owner, id, { kind: "text", text, client: input.client_id, seen: input.seen });
}

/** The brand asks for the video's link (once in 24 hours; the creator answers with the link or in words). */
export async function requestChatVideo(user: SessionUser, id: string) {
  const owner = await myChat(user, id);
  if (owner.side !== "brand") throw errors.forbidden();
  await assertCanWrite(owner);
  return post(user, owner, id, { kind: "video_request" });
}

/** The chat is on screen up to this message. `read`: whether the mark moved. */
export async function markChatRead(user: SessionUser, id: string, input: ChatReadInput) {
  const owner = await myChat(user, id);
  const { data, error } = await createAdminClient().rpc("chat_read", {
    p_application: id,
    p_side: owner.side,
    p_up_to: Number(input.up_to),
  });
  if (error && !missing(error)) throw error;
  return { read: data ?? false };
}

/** A report to the founders, with a copy of the last messages. `block` closes the chat for both sides. */
export async function reportChat(user: SessionUser, id: string, input: ChatReportInput) {
  const owner = await myChat(user, id);
  const { error } = await createAdminClient().rpc("chat_report", {
    p_application: id,
    p_side: owner.side,
    p_reporter: user.id,
    p_reason: input.reason,
    p_block: input.block,
  });
  if (error) {
    if (missing(error)) throw errors.notFound("chat");
    throw chatRefusal(error) ?? error;
  }
  await track(user.id, "chat_reported", { application_id: id, side: owner.side });
  return { closed: input.block || (await readSummary(owner, id)).closed };
}

// ── What the platform writes itself. The decision or the link is saved already: these never throw. ──

/**
 * The brand's decision, in the chat: accepted with the automatic message in the creator's language, declined
 * with the brand's note. `start` false (a listing closed and the rest declined): only chats already there.
 */
export async function postChatResult(o: {
  applicationId: string;
  result: ApplicationResult;
  /** Null: the platform declined it, the listing ended with no answer. */
  by: string | null;
  note?: string | null;
  start: boolean;
}): Promise<void> {
  try {
    const { data, error } = await createAdminClient().rpc("chat_result", {
      p_application: o.applicationId,
      p_result: o.result,
      // The function takes null; the generated types do not know.
      p_sender: o.by as string,
      p_text: o.result === "accepted" ? await acceptMessage(o.applicationId) : storable(o.note ?? ""),
      p_start: o.start,
    });
    if (error && !missing(error)) throw error;
    // The note, when one was written. A push only for being picked: a decline comes by e-mail.
    const note = data?.[0];
    if (note && o.result === "accepted") after(() => notifyChatMessage(o.applicationId, note.id));
  } catch (e) {
    warn("result", e);
  }
}

/** "Hi Aysel! We accepted your application…". Unreadable names or listing: only the note goes. */
async function acceptMessage(applicationId: string): Promise<string> {
  try {
    const { data, error } = await createAdminClient()
      .from("applications")
      .select(
        "creator:creators!inner(display_name, profile:profiles!inner(locale)), campaign:campaigns!inner(title)",
      )
      .eq("id", applicationId)
      .single();
    if (error) throw error;
    const { creator, campaign } = data;
    const t = await getTranslations({ locale: toEmailLang(creator.profile.locale), namespace: "chat" });
    return t("acceptMessage", {
      name: firstName(creator.display_name) ?? creator.display_name,
      listing: campaign.title ?? "",
    });
  } catch (e) {
    warn("accept message", e);
    return "";
  }
}

/** The creator added the video's link (the first one; the brand gets its own e-mail about it). */
export async function postChatVideo(applicationId: string, by: string): Promise<void> {
  try {
    const { data, error } = await createAdminClient().rpc("chat_post", {
      p_application: applicationId,
      p_side: "creator",
      p_sender: by,
      p_kind: "video",
    });
    // Refused: the chat is closed. The video is saved all the same.
    if (error && !missing(error) && !chatRefusal(error)) throw error;
    if (data) after(() => notifyChatMessage(applicationId, data.id));
  } catch (e) {
    warn("video", e);
  }
}

/** Whether the creator can write to the brand about this application (the accept e-mail leads there). */
export async function hasOpenChat(applicationId: string): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("chats")
    .select("application_id")
    .eq("application_id", applicationId)
    .not("opened_at", "is", null)
    .is("blocked_at", null)
    .maybeSingle();
  if (error && !missing(error)) warn("open", error);
  return !!data;
}

/** Never the text of a message: only what failed. */
function warn(what: string, e: unknown) {
  const { code, message } = (e ?? {}) as { code?: string; message?: string };
  console.warn(`[chat ${what}] failed`, code ?? message ?? "unknown");
}
