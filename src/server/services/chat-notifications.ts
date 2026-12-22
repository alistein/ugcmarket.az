import "server-only";
import type { ChatMessage, ChatSide } from "@/schemas/chat";
import { missing } from "@/server/db/missing";
import { createAdminClient } from "@/server/db/supabase";
import { buildChatMessage, chatPath, excerpt } from "@/server/emails/chat-message";
import { sendSystemEmail } from "@/server/emails/log";
import { type EmailLang, toEmailLang } from "@/server/emails/shell";
import { resendKeyMissing } from "@/server/env";
import { pushConfigured, type PushMessage, sendPush } from "@/server/push";
import { MAX_DEVICES } from "./push-subscriptions";

/**
 * Telling people about chat messages they have not seen (spec "UGCMarket Chat: v1", D9, D10).
 *
 * - Push: `notifyChatMessage`, right after a message is written, to every device of the other side.
 * - E-mail: `runChatNotifications`, every 5 minutes: unread for 10 minutes, one per chat and person until
 *   their side opens the chat. Who is due is one query (`chat_emails_due`, migration 20261229100200), so
 *   a run with nothing to do costs one call, and none at night.
 *
 * Both only in the side's hours, Baku time. Every send is claimed first by a `chat_notifications` row, and
 * the claim is given back when the send fails. Service role throughout: the tables are closed, and the
 * cron has no user.
 */

const MIN = 60_000;
const DAY = 86_400_000;
const BAKU_MS = 4 * 3_600_000;
/** From and to, in minutes of the Baku day (D9). */
export const CHAT_HOURS: Record<ChatSide, { start: number; end: number }> = {
  brand: { start: 9 * 60, end: 20 * 60 },
  creator: { start: 9 * 60, end: 22 * 60 },
};
export const EMAIL_WAIT_MS = 10 * MIN;
/** A failed e-mail is tried again for this long after it was due; then the claim stays. */
export const RETRY_MS = 120 * MIN;
/** Per run: keeps it short, and Resend under its rate limit. The rest go 5 minutes later. */
const EMAILS_PER_RUN = 40;
/** This many failures in a row: Resend is down, stop until the next run. */
const MAX_FAILURES = 3;
const SEND_PAUSE_MS = 550;

const SIDES = ["brand", "creator"] as const;
const other = (side: ChatSide): ChatSide => (side === "brand" ? "creator" : "brand");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ── Decisions ───────────────────────────────────────────────────────────────

/** The Baku day's opening and closing moment for this side. */
function hours(side: ChatSide, now: Date) {
  const midnight = Math.floor((now.getTime() + BAKU_MS) / DAY) * DAY - BAKU_MS;
  return { open: midnight + CHAT_HOURS[side].start * MIN, close: midnight + CHAT_HOURS[side].end * MIN };
}

export function inChatHours(side: ChatSide, now: Date): boolean {
  const { open, close } = hours(side, now);
  return now.getTime() >= open && now.getTime() < close;
}

/** What decides whether a side still has to hear about a message. */
export type ChatState = {
  blocked: boolean;
  result: string | null;
  /** The last message each side has had on screen. */
  read: Record<ChatSide, number>;
};

const unread = (chat: ChatState, side: ChatSide, messageId: number) =>
  !chat.blocked && chat.result !== "declined" && messageId > chat.read[side];

/**
 * The side to push this message to, or null: a closed chat (a decline included, its e-mail tells it),
 * already seen, or outside that side's hours, when a push is not sent at all.
 */
export function pushSide(
  message: { id: number; side: ChatSide; kind: string },
  chat: ChatState,
  now: Date,
): ChatSide | null {
  const side = other(message.side);
  if (message.kind === "declined") return null;
  return unread(chat, side, message.id) && inChatHours(side, now) ? side : null;
}

/** Asked again right before each e-mail: the list is minutes old by the end of a long run. */
export function emailStillDue(
  due: { side: ChatSide; firstId: number; firstAt: Date },
  chat: ChatState,
  /** The newest message this person was already e-mailed about in this chat; 0: none. */
  emailedId: number,
  now: Date,
): boolean {
  return (
    unread(chat, due.side, due.firstId) &&
    // One until the side opens the chat: an e-mail about something after the seen mark is that one.
    emailedId <= chat.read[due.side] &&
    now.getTime() - due.firstAt.getTime() >= EMAIL_WAIT_MS &&
    inChatHours(due.side, now)
  );
}

/** Whether a failed e-mail may be tried again: up to 2 hours from when it was due, the night not counted. */
export function mayRetry(side: ChatSide, firstAt: Date, now: Date): boolean {
  const dueAt = Math.max(firstAt.getTime() + EMAIL_WAIT_MS, hours(side, now).open);
  return now.getTime() - dueAt < RETRY_MS;
}

/** What a push says when the message has no words of its own. */
const EVENT: Record<Exclude<ChatMessage["kind"], "text" | "declined">, Record<EmailLang, string>> = {
  accepted: {
    az: "Müraciətiniz qəbul edildi",
    ru: "Ваш отклик принят",
    en: "Your application was accepted",
  },
  video_request: {
    az: "Brend paylaşım linkini istəyir",
    ru: "Бренд просит ссылку на публикацию",
    en: "The brand is asking for your post link",
  },
  video: {
    az: "Kreator paylaşım linkini əlavə etdi",
    ru: "Креатор добавил ссылку на публикацию",
    en: "The creator added the post link",
  },
};

export function chatPush(o: {
  side: ChatSide;
  lang: EmailLang;
  chatId: string;
  /** The brand's name for a creator, never the colleague's (D5). */
  sender: string;
  kind: string;
  text: string;
}): PushMessage {
  const event = EVENT[o.kind as keyof typeof EVENT];
  return {
    title: excerpt(o.sender, 60) || "UGCMarket",
    body: event ? event[o.lang] : excerpt(o.text),
    url: chatPath(o.side, o.lang, o.chatId),
    tag: `chat-${o.chatId}`,
    chat: o.chatId,
  };
}

// ── The chat ────────────────────────────────────────────────────────────────

type Chat = ChatState & {
  brandId: string;
  creatorProfileId: string;
  /** What the other side calls each side. */
  names: Record<ChatSide, string>;
  title: string | null;
};

async function loadChat(id: string): Promise<Chat | null> {
  const { data, error } = await createAdminClient()
    .from("chats")
    .select(
      "brand_id, blocked_at, brand_read_id, creator_read_id, brand:brands!inner(name), creator:creators!inner(display_name, profile_id), application:applications!inner(result, campaign:campaigns!inner(title))",
    )
    .eq("application_id", id)
    .maybeSingle();
  if (missing(error)) return null;
  if (error) throw error;
  if (!data) return null;
  return {
    blocked: data.blocked_at !== null,
    result: data.application.result,
    read: { brand: data.brand_read_id, creator: data.creator_read_id },
    brandId: data.brand_id,
    creatorProfileId: data.creator.profile_id,
    names: { brand: data.brand.name, creator: data.creator.display_name ?? "" },
    title: data.application.campaign.title,
  };
}

/** The side's people now: who left the team is not in it. Blocked accounts are left out. */
async function people(chat: Chat, side: ChatSide): Promise<string[]> {
  const admin = createAdminClient();
  let ids = [chat.creatorProfileId];
  if (side === "brand") {
    const { data, error } = await admin
      .from("brand_members")
      .select("profile_id")
      .eq("brand_id", chat.brandId);
    if (error) throw error;
    ids = data.map((m) => m.profile_id);
  }
  if (!ids.length) return [];
  const { data, error } = await admin.from("profiles").select("id").in("id", ids).eq("status", "active");
  if (error) throw error;
  return data.map((p) => p.id);
}

// ── Claims ──────────────────────────────────────────────────────────────────

type Claim = { chat_id: string; profile_id: string; channel: "email" | "push"; message_id: number };

/** The claim's id; null: somebody else has it. */
async function claim(row: Claim): Promise<number | null> {
  const { data, error } = await createAdminClient()
    .from("chat_notifications")
    .insert(row)
    .select("id")
    .single();
  if (!error) return data.id;
  if (error.code !== "23505") console.warn("[chat notify] claim failed", error.code);
  return null;
}

async function release(id: number) {
  const { error } = await createAdminClient().from("chat_notifications").delete().eq("id", id);
  if (error) console.warn("[chat notify] release failed", error.code);
}

const warn = (what: string, e: unknown) =>
  console.warn(`[chat notify] ${what} failed`, e instanceof Error ? e.name : "unknown");

// ── Push ────────────────────────────────────────────────────────────────────

/**
 * A message was written: push it to every device of the other side's people. Called after the response is
 * sent. Never throws. Without VAPID keys, or before the chat migration, it does nothing.
 */
export async function notifyChatMessage(applicationId: string, messageId: number): Promise<void> {
  if (!pushConfigured()) return;
  try {
    const now = new Date();
    const admin = createAdminClient();
    const [chat, { data: message, error }] = await Promise.all([
      loadChat(applicationId),
      admin
        .from("chat_messages")
        .select("id, side, sender_id, kind, text")
        .eq("chat_id", applicationId)
        .eq("id", messageId)
        .maybeSingle(),
    ]);
    if (missing(error)) return;
    if (error) throw error;
    if (!chat || !message) return;
    const side = pushSide({ ...message, side: message.side as ChatSide }, chat, now);
    if (!side) return;

    const to = (await people(chat, side)).filter((id) => id !== message.sender_id);
    if (!to.length) return;
    const devices = await admin
      .from("web_push_subscriptions")
      .select("id, profile_id, endpoint, p256dh, auth, locale")
      .in("profile_id", to)
      .order("last_seen_at", { ascending: false });
    if (devices.error) throw devices.error;

    // A phone that is offline until the side's hours are over does not ring at night.
    const ttl = (hours(side, now).close - now.getTime()) / 1000;
    const topic = applicationId.replace(/-/g, "");
    await Promise.all(
      to.map(async (profileId) => {
        const own = devices.data.filter((d) => d.profile_id === profileId).slice(0, MAX_DEVICES);
        if (!own.length) return;
        const claimed = await claim({
          chat_id: applicationId,
          profile_id: profileId,
          channel: "push",
          message_id: messageId,
        });
        if (claimed === null) return;
        const sent = await Promise.all(
          own.map((d) =>
            sendPush(
              d,
              chatPush({
                side,
                lang: toEmailLang(d.locale),
                chatId: applicationId,
                sender: chat.names[other(side)],
                kind: message.kind,
                text: message.text,
              }),
              { ttl, topic },
            ),
          ),
        );
        const gone = own.filter((_, i) => {
          const r = sent[i];
          if (r && !r.ok && !r.gone) console.warn("[chat notify] push failed", r.error);
          return r && !r.ok && r.gone;
        });
        if (gone.length)
          await admin
            .from("web_push_subscriptions")
            .delete()
            .in(
              "id",
              gone.map((d) => d.id),
            );
        if (!sent.some((r) => r.ok)) await release(claimed);
      }),
    );
  } catch (e) {
    warn("push", e);
  }
}

// ── E-mail ──────────────────────────────────────────────────────────────────

/** The person's switch and settings-link token; the row (and so the token) is made on first use. */
async function emailPrefs(side: ChatSide, profileId: string): Promise<{ on: boolean; token: string | null }> {
  const admin = createAdminClient();
  const table = side === "brand" ? "brand_notification_prefs" : "creator_notification_prefs";
  const created = await admin
    .from(table)
    .upsert({ profile_id: profileId }, { onConflict: "profile_id", ignoreDuplicates: true });
  if (created.error) throw created.error;
  const { data, error } = await admin
    .from(table)
    .select("chat_messages, email_token")
    .eq("profile_id", profileId)
    .single();
  if (error) throw error;
  return { on: data.chat_messages, token: data.email_token };
}

type Due = {
  chat_id: string;
  side: string;
  profile_id: string;
  email: string;
  locale: string;
  first_id: number;
  first_at: string;
  message_id: number;
};

async function emailOne(d: Due): Promise<"sent" | "skipped" | "failed"> {
  const admin = createAdminClient();
  const side = d.side as ChatSide;
  const firstAt = new Date(d.first_at);
  const [chat, message, last, prefs] = await Promise.all([
    loadChat(d.chat_id),
    admin.from("chat_messages").select("kind, text").eq("id", d.message_id).maybeSingle(),
    admin
      .from("chat_notifications")
      .select("message_id")
      .eq("chat_id", d.chat_id)
      .eq("profile_id", d.profile_id)
      .eq("channel", "email")
      .order("message_id", { ascending: false })
      .limit(1)
      .maybeSingle(),
    emailPrefs(side, d.profile_id),
  ]);
  if (message.error) throw message.error;
  if (last.error) throw last.error;
  if (!chat || !message.data || !prefs.on) return "skipped";
  if (!emailStillDue({ side, firstId: d.first_id, firstAt }, chat, last.data?.message_id ?? 0, new Date()))
    return "skipped";

  // The oldest unseen message, not the quoted one: it is the same for a run that sees one more message.
  const claimed = await claim({
    chat_id: d.chat_id,
    profile_id: d.profile_id,
    channel: "email",
    message_id: d.first_id,
  });
  if (claimed === null) return "skipped";

  let sent = false;
  try {
    const lang = toEmailLang(d.locale);
    const mail = buildChatMessage({
      side,
      lang,
      chatId: d.chat_id,
      sender: chat.names[other(side)],
      title: chat.title,
      kind: message.data.kind === "video_request" ? "video_request" : "text",
      text: message.data.text,
      token: prefs.token,
    });
    sent = await sendSystemEmail({
      template: side === "brand" ? "chat-message-brand" : "chat-message-creator",
      to: d.email,
      profileId: d.profile_id,
      lang,
      mail,
      devLink: mail.url,
    });
  } finally {
    // Given back so the next run tries again, but not for days: a dead address would fail forever.
    if (!sent && mayRetry(side, firstAt, new Date())) await release(claimed);
  }
  return sent ? "sent" : "failed";
}

/** The cron: everybody whose e-mail is due now, at most 40. Never two for one chat until it is opened. */
export async function runChatNotifications(
  now = new Date(),
): Promise<{ sent: number; skipped: number; failed: number }> {
  const result = { sent: 0, skipped: 0, failed: 0 };
  const sides = SIDES.filter((s) => inChatHours(s, now));
  if (!sides.length) return result;
  const { data, error } = await createAdminClient().rpc("chat_emails_due", {
    p_sides: sides,
    p_limit: EMAILS_PER_RUN,
  });
  // Before the migration there are no chats.
  if (missing(error)) return result;
  if (error) throw error;
  if (!data.length || resendKeyMissing("chat messages")) return result;

  let failures = 0;
  for (const due of data) {
    let outcome: "sent" | "skipped" | "failed" = "failed";
    try {
      outcome = await emailOne(due);
    } catch (e) {
      warn("e-mail", e);
    }
    result[outcome] += 1;
    if (outcome === "skipped") continue;
    failures = outcome === "failed" ? failures + 1 : 0;
    if (failures >= MAX_FAILURES) break;
    await sleep(SEND_PAUSE_MS);
  }
  return result;
}
