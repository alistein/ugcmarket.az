import { z } from "zod";

/**
 * Chat between a brand and a creator (spec "UGCMarket Chat: v1"). One chat per application, and its id is the
 * application's id everywhere: in the API, in links (`?chat=<id>`) and in the database.
 */

export const CHAT_TEXT_MAX = 2000;

/** Which side of the chat somebody is on. The brand is a team; the creator sees only its name. */
export type ChatSide = "brand" | "creator";

/** POST /api/chats/:id/messages. Trimmed: a message of spaces is empty. */
export const ChatMessageInput = z.object({
  text: z.string().trim().min(1, "validation.required").max(CHAT_TEXT_MAX, "validation.tooLong"),
  /** Made by the browser once per message: sending it again returns the first one. */
  client_id: z.uuid(),
  /** The last message on the writer's screen: what came after it stays unread. */
  seen: z
    .string()
    .regex(/^\d{1,18}$/)
    .optional(),
});
export type ChatMessageInput = z.infer<typeof ChatMessageInput>;

/** POST /api/chats/:id/read: the last message on screen. */
export const ChatReadInput = z.object({ up_to: z.string().regex(/^\d{1,18}$/) });
export type ChatReadInput = z.infer<typeof ChatReadInput>;

export const CHAT_REPORT_REASONS = ["abuse", "spam", "fraud", "other"] as const;
export type ChatReportReason = (typeof CHAT_REPORT_REASONS)[number];
/** POST /api/chats/:id/report. `block` closes the chat for both sides. */
export const ChatReportInput = z.object({ reason: z.enum(CHAT_REPORT_REASONS), block: z.boolean() });
export type ChatReportInput = z.infer<typeof ChatReportInput>;

/** GET /api/chats/:id?after=<message id>: only what is newer. */
export const ChatDetailQuery = z.object({
  after: z
    .string()
    .regex(/^\d{1,18}$/)
    .optional(),
});

/** POST /api/push/subscription: what the browser's PushSubscription gives, and the page's language. */
export const PushSubscriptionInput = z.object({
  endpoint: z.url({ protocol: /^https$/ }).max(1000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
  locale: z.enum(["az", "ru", "en"]),
});
export type PushSubscriptionInput = z.infer<typeof PushSubscriptionInput>;
/** DELETE /api/push/subscription */
export const PushSubscriptionRemove = PushSubscriptionInput.pick({ endpoint: true });
export type PushSubscriptionRemove = z.infer<typeof PushSubscriptionRemove>;

export type ChatMessage = {
  /** A growing number as text ("applied" for the application's own message): newer is larger. */
  id: string;
  /** All but "text" are written by the platform, on both sides. "video_request": the brand asked for the link. */
  kind: "text" | "accepted" | "declined" | "video_request" | "video";
  side: ChatSide;
  text: string;
  /** What the creator wrote when applying: the first thing in the chat (founders, 2026-12-22). */
  application?: boolean;
  /** First name of who on the brand's team wrote it: only the team gets this. */
  author?: string;
  created_at: string;
};

/** How fast the other side usually answers. null: too few chats, or slower than a day (never shown). */
export type ReplyTime = "hour" | "hours" | "day" | null;

/** The application's listing, as the bar pinned on top of the chat shows it. */
export type ChatListing = {
  application_id: string;
  /** The brand's decision on the application. */
  result: "accepted" | "declined" | null;
  post_url: string | null;
  id: string;
  title: string;
  compensation_type: string;
  compensation_value: number | null;
  currency: string;
  gift_type: string | null;
  deliverables: { format: string; count: number }[];
  /** yyyy-mm-dd */
  deadline: string | null;
};

/** One chat per application, so per listing and creator: declining one closes that chat only (founders, 2026-12-22). */
export type ChatSummary = {
  /** The application it belongs to. */
  id: string;
  name: string;
  avatar_url: string | null;
  listing: ChatListing;
  instagram: string | null;
  reply_time: ReplyTime;
  /** Messages from the other side that nobody on this side has seen ("accepted" does not count). */
  unread: number;
  /**
   * When the other side last had this chat open on screen (a brand: anyone on its team); null: never. My
   * messages up to then show as seen. Opening the e-mail or the push does not count, only the chat itself
   * (founders, 2026-12-22).
   */
  other_read_at: string | null;
  /** Read-only for both: reported and blocked, or the application was declined. */
  closed: boolean;
  /** Creator, in a chat's own answer: declined because the listing ended with no decision. */
  expired?: boolean;
  /** Creator: the brand has neither written nor accepted yet (a decline it took back), so there is no answering. */
  waiting?: boolean;
  /** Brand: accepted, no video link yet, and not asked for one in the last 24 hours. */
  can_ask_video?: boolean;
  /** In the list: only the newest one. In a chat's own answer: all of them, or those after `after`. */
  messages: ChatMessage[];
};

/**
 * GET /api/chats, newest first. `enabled` false: the chat's tables are not in the database yet, so nothing
 * about it may show. A brand's applications without a chat are not in it (nobody wrote yet).
 */
export type ChatInbox = { enabled: boolean; chats: ChatSummary[] };

/**
 * GET /api/chats/:id. For the brand it also answers for an application that has no chat yet: the application's
 * own message, `exists` false, and sending opens it. The creator gets 404 until the brand opened it.
 */
export type ChatDetail = ChatSummary & { exists: boolean };
