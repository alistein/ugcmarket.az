import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

type Row = Record<string, unknown>;
type Call = { table: string; op: string; columns: string; values?: unknown; eq: Row };
type Answer = { data?: unknown; error?: { code: string } | null };

/** A Supabase client that answers from `answer` and remembers what was asked. */
const db = vi.hoisted(() => ({
  calls: [] as Call[],
  answer: (() => ({ data: null })) as (c: Call) => Answer,
}));
const client = vi.hoisted(() => () => {
  const start = (table: string) => {
    const call: Call = { table, op: "select", columns: "", eq: {} };
    const q: Record<string, unknown> = {};
    const done = () => {
      db.calls.push(call);
      return Promise.resolve({ data: null, error: null, ...db.answer(call) });
    };
    for (const op of ["insert", "update", "upsert", "delete"])
      q[op] = (values: unknown) => {
        call.op = op;
        call.values = values;
        return q;
      };
    q.select = (columns: string) => {
      call.columns = columns;
      return q;
    };
    for (const f of ["eq", "in"])
      q[f] = (k: string, v: unknown) => {
        call.eq[k] = v;
        return q;
      };
    for (const f of ["order", "limit", "range", "single", "maybeSingle"]) q[f] = () => q;
    q.then = (a: never, b: never) => done().then(a, b);
    return q;
  };
  return {
    from: start,
    rpc: (name: string, values: unknown) => {
      const q = start(`rpc:${name}`) as { insert: (v: unknown) => unknown };
      return q.insert(values);
    },
  };
});
vi.mock("@/server/db/supabase", () => ({
  createAdminClient: client,
  createUserClient: async () => client(),
}));
const push = vi.hoisted(() => ({ on: true, send: vi.fn() }));
vi.mock("@/server/push", () => ({ pushConfigured: () => push.on, sendPush: push.send }));
const mail = vi.hoisted(() => vi.fn());
vi.mock("@/server/emails/log", () => ({ sendSystemEmail: mail }));
vi.mock("@/server/env", () => ({ serverEnv: {}, resendKeyMissing: () => false }));
vi.mock("@/server/analytics", () => ({ track: vi.fn() }));

import type { SessionUser } from "@/server/auth";
import { getCreatorNotificationPrefs, updateCreatorNotificationPrefs } from "./application-results";
import { getNotificationPrefs, updateNotificationPrefs } from "./brand-notifications";
import {
  chatPush,
  emailStillDue,
  inChatHours,
  mayRetry,
  notifyChatMessage,
  pushSide,
  runChatNotifications,
} from "./chat-notifications";

/** Baku is UTC+4. */
const baku = (time: string) => new Date(`2026-12-22T${time}:00+04:00`);
const open = { blocked: false, result: null, read: { brand: 0, creator: 0 } };
const CHAT = "00000000-0000-0000-0004-000000000001";

beforeEach(() => {
  db.calls = [];
  push.on = true;
  push.send.mockReset().mockResolvedValue({ ok: true });
  mail.mockReset().mockResolvedValue(true);
  vi.useFakeTimers({ now: baku("12:00"), toFake: ["Date"] });
  return () => vi.useRealTimers();
});

describe("who is told, and when", () => {
  it("keeps each side's hours in Baku", () => {
    const at = (t: string) => [inChatHours("brand", baku(t)), inChatHours("creator", baku(t))];
    expect(at("08:59")).toEqual([false, false]);
    expect(at("09:00")).toEqual([true, true]);
    expect(at("19:59")).toEqual([true, true]);
    expect(at("20:00")).toEqual([false, true]);
    expect(at("22:00")).toEqual([false, false]);
    expect(at("00:30")).toEqual([false, false]);
  });

  it("pushes to the other side only, while the chat is open, unseen and in hours", () => {
    const m = { id: 5, side: "brand" as const, kind: "text" };
    const noon = baku("12:00");
    expect(pushSide(m, open, noon)).toBe("creator");
    expect(pushSide({ ...m, side: "creator" }, open, noon)).toBe("brand");
    expect(pushSide({ ...m, kind: "accepted" }, { ...open, result: "accepted" }, noon)).toBe("creator");
    expect(pushSide({ ...m, kind: "declined" }, open, noon)).toBeNull();
    // The decline's own words.
    expect(pushSide(m, { ...open, result: "declined" }, noon)).toBeNull();
    expect(pushSide(m, { ...open, blocked: true }, noon)).toBeNull();
    expect(pushSide(m, { ...open, read: { brand: 0, creator: 5 } }, noon)).toBeNull();
    // The author's own seen mark says nothing about the other side.
    expect(pushSide(m, { ...open, read: { brand: 5, creator: 4 } }, noon)).toBe("creator");
    expect(pushSide(m, open, baku("23:00"))).toBeNull();
  });

  it("e-mails after 10 minutes, once until the side opens the chat", () => {
    const due = { side: "creator" as const, firstId: 5, firstAt: baku("12:00") };
    const read = (creator: number) => ({ ...open, read: { brand: 0, creator } });
    expect(emailStillDue(due, open, 0, baku("12:09"))).toBe(false);
    expect(emailStillDue(due, open, 0, baku("12:10"))).toBe(true);
    // Told about 3, and never opened since.
    expect(emailStillDue(due, read(2), 3, baku("12:10"))).toBe(false);
    // Told about 3, opened, then 5 came.
    expect(emailStillDue(due, read(4), 3, baku("12:10"))).toBe(true);
    expect(emailStillDue(due, read(5), 0, baku("12:10"))).toBe(false);
    expect(emailStillDue(due, { ...open, result: "declined" }, 0, baku("12:10"))).toBe(false);
    expect(emailStillDue(due, open, 0, baku("22:00"))).toBe(false);
  });

  it("tries a failed e-mail again for 2 hours, the night not counted", () => {
    expect(mayRetry("brand", baku("12:00"), baku("14:09"))).toBe(true);
    expect(mayRetry("brand", baku("12:00"), baku("14:10"))).toBe(false);
    const night = new Date("2026-12-21T23:00:00+04:00");
    expect(mayRetry("brand", night, baku("10:59"))).toBe(true);
    expect(mayRetry("brand", night, baku("11:00"))).toBe(false);
  });

  it("writes the push from the brand, with words or the event", () => {
    const o = { side: "creator" as const, lang: "az" as const, chatId: "c1", sender: "Nur Kafe" };
    expect(chatPush({ ...o, kind: "text", text: "a".repeat(200) })).toEqual({
      title: "Nur Kafe",
      body: `${"a".repeat(120)}…`,
      url: "/az/me/messages?chat=c1",
      tag: "chat-c1",
      chat: "c1",
    });
    expect(chatPush({ ...o, kind: "accepted", text: "" }).body).toBe("Müraciətiniz qəbul edildi");
  });
});

const chatRow = {
  brand_id: "brand",
  blocked_at: null,
  brand_read_id: 0,
  creator_read_id: 0,
  brand: { name: "Nur Kafe" },
  creator: { display_name: "Aysel", profile_id: "aysel" },
  application: { result: null, campaign: { title: "Yay" } },
};
const device = (id: string, profile_id: string) => ({
  id,
  profile_id,
  endpoint: `https://fcm.googleapis.com/${id}`,
  p256dh: "k",
  auth: "a",
  locale: "ru",
});
const written = (table: string, op: string) => db.calls.filter((c) => c.table === table && c.op === op);

describe("push", () => {
  const answers = (message: Row, over: (c: Call) => Answer | undefined = () => undefined) => {
    db.answer = (c) => {
      const special = over(c);
      if (special) return special;
      if (c.op === "insert") return { data: { id: 77 } };
      if (c.op !== "select") return {};
      if (c.table === "chats") return { data: chatRow };
      if (c.table === "chat_messages") return { data: { id: 5, kind: "text", text: "Salam", ...message } };
      if (c.table === "brand_members") return { data: [{ profile_id: "owner" }, { profile_id: "mate" }] };
      if (c.table === "profiles") return { data: (c.eq.id as string[]).map((id) => ({ id })) };
      return { data: [device("d1", "owner"), device("d2", "owner"), device("d3", "mate")] };
    };
  };

  it("goes to every device of the team, claimed per person", async () => {
    answers({ side: "creator", sender_id: "aysel" });
    await notifyChatMessage(CHAT, 5);
    expect(push.send).toHaveBeenCalledTimes(3);
    expect(push.send.mock.calls[0]?.[1]).toMatchObject({
      title: "Aysel",
      url: `/ru/brand/messages?chat=${CHAT}`,
    });
    // Until 20:00.
    expect(push.send.mock.calls[0]?.[2]).toEqual({ ttl: 8 * 3600, topic: CHAT.replace(/-/g, "") });
    expect(written("chat_notifications", "insert").map((c) => (c.values as Row).profile_id)).toEqual([
      "owner",
      "mate",
    ]);
  });

  it("does not send what somebody else claimed", async () => {
    answers({ side: "creator", sender_id: "aysel" }, (c) =>
      c.table === "chat_notifications" ? { data: null, error: { code: "23505" } } : undefined,
    );
    await notifyChatMessage(CHAT, 5);
    expect(push.send).not.toHaveBeenCalled();
  });

  it("deletes dead devices and gives the claim back when nothing went out", async () => {
    answers({ side: "creator", sender_id: "aysel" });
    push.send.mockImplementation(async (d: { id: string }) =>
      d.id === "d3" ? { ok: false, gone: true, error: "push service 410" } : { ok: true },
    );
    await notifyChatMessage(CHAT, 5);
    expect(written("web_push_subscriptions", "delete").map((c) => c.eq.id)).toEqual([["d3"]]);
    expect(written("chat_notifications", "delete")).toHaveLength(1);
  });

  it("does nothing without keys or before the migration, and never throws", async () => {
    push.on = false;
    await notifyChatMessage(CHAT, 5);
    expect(db.calls).toHaveLength(0);
    push.on = true;
    db.answer = () => ({ error: { code: "PGRST205" } });
    await notifyChatMessage(CHAT, 5);
    db.answer = () => {
      throw new Error("down");
    };
    await notifyChatMessage(CHAT, 5);
    expect(push.send).not.toHaveBeenCalled();
  });
});

describe("e-mail run", () => {
  const due = {
    chat_id: CHAT,
    side: "creator",
    profile_id: "aysel",
    email: "a@example.com",
    locale: "az",
    first_id: 4,
    first_at: baku("11:40").toISOString(),
    message_id: 5,
  };
  const answers = (over: (c: Call) => Answer | undefined = () => undefined) => {
    db.answer = (c) => {
      const special = over(c);
      if (special) return special;
      if (c.table === "rpc:chat_emails_due") return { data: [due] };
      if (c.op === "insert") return { data: { id: 77 } };
      if (c.op !== "select") return {};
      if (c.table === "chats") return { data: chatRow };
      if (c.table === "chat_messages") return { data: { kind: "text", text: "Salam" } };
      if (c.table === "creator_notification_prefs")
        return { data: { chat_messages: true, email_token: "tok" } };
      return { data: null };
    };
  };

  it("claims the oldest unseen message, then sends the newest", async () => {
    answers();
    expect(await runChatNotifications()).toEqual({ sent: 1, skipped: 0, failed: 0 });
    expect(written("chat_notifications", "insert")[0]?.values).toMatchObject({
      message_id: 4,
      channel: "email",
    });
    expect(mail.mock.calls[0]?.[0]).toMatchObject({ template: "chat-message-creator", to: "a@example.com" });
    expect(mail.mock.calls[0]?.[0].mail.subject).toBe("Nur Kafe sizə yazdı");
    expect(written("chat_notifications", "delete")).toHaveLength(0);
  });

  it("gives the claim back when sending fails", async () => {
    answers();
    mail.mockResolvedValue(false);
    expect(await runChatNotifications()).toEqual({ sent: 0, skipped: 0, failed: 1 });
    expect(written("chat_notifications", "delete")[0]?.eq).toEqual({ id: 77 });
  });

  it("skips what was read, switched off or claimed meanwhile", async () => {
    for (const [table, data, error] of [
      ["chats", { ...chatRow, creator_read_id: 5 }, null],
      ["creator_notification_prefs", { chat_messages: false, email_token: "tok" }, null],
      ["chat_notifications", null, { code: "23505" }],
    ] as const) {
      answers((c) =>
        c.table === table && (table !== "chat_notifications" || c.op === "insert")
          ? { data, error }
          : undefined,
      );
      expect(await runChatNotifications(), table).toEqual({ sent: 0, skipped: 1, failed: 0 });
    }
    expect(mail).not.toHaveBeenCalled();
  });

  it("asks for nobody at night, for creators only in the evening, and copes without the migration", async () => {
    answers();
    await runChatNotifications(baku("23:00"));
    expect(db.calls).toHaveLength(0);
    answers((c) => (c.table.startsWith("rpc") ? { error: { code: "PGRST202" } } : undefined));
    expect(await runChatNotifications(baku("21:00"))).toEqual({ sent: 0, skipped: 0, failed: 0 });
    expect(db.calls[0]?.values).toMatchObject({ p_sides: ["creator"] });
  });
});

describe("the other switches before the chat migration", () => {
  const user = { id: "u1", email: null, role: "creator", status: "active" } as SessionUser;
  /** A database without `chat_messages`: naming it fails, as PostgREST does. */
  const old = (row: Row) => {
    db.answer = (c) => {
      const values = (c.values ?? {}) as Row;
      if (c.columns.includes("chat_messages") || "chat_messages" in values)
        return { error: { code: c.op === "select" ? "42703" : "PGRST204" } };
      return { data: { ...row, ...values } };
    };
  };

  it("reads and saves a creator's as before", async () => {
    old({ application_results: false, brand_interest: true, weekly_digest: false });
    expect(await getCreatorNotificationPrefs(user)).toEqual({
      application_results: false,
      brand_interest: true,
      weekly_digest: false,
    });
    expect(await updateCreatorNotificationPrefs(user, { weekly_digest: true })).toEqual({
      application_results: false,
      brand_interest: true,
      weekly_digest: true,
    });
    // Its own switch alone: nothing to save, the others as they are.
    expect(await updateCreatorNotificationPrefs(user, { chat_messages: false })).toEqual({
      application_results: false,
      brand_interest: true,
      weekly_digest: false,
    });
  });

  it("reads and saves a brand member's as before, the application mode included", async () => {
    const row = {
      new_application_mode: "each",
      daily_summary: false,
      post_submitted: true,
      deadline_soon: false,
      team_joined: true,
    };
    old(row);
    expect(await getNotificationPrefs(user)).toEqual(row);
    expect(await updateNotificationPrefs(user, { deadline_soon: true, chat_messages: true })).toEqual({
      ...row,
      deadline_soon: true,
    });
    const saved = db.calls.filter((c) => c.op === "update").at(-1);
    expect(saved?.values).toEqual({ deadline_soon: true });
  });
});
