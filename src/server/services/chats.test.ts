import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/server/auth";
import type { InboxRow } from "./chat-lib";

type Answer = { data: unknown; error: { code: string; message?: string } | null };
type Call = { client: "user" | "admin"; on: string; args: unknown };

/** The two Supabase clients: every read or call answers with what the test put under its table or function. */
const db = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  calls: [] as unknown[],
  after: [] as (() => unknown)[],
}));
const calls = () => db.calls as Call[];
const set = (on: string, data: unknown, error: Answer["error"] = null) => (db.answers[on] = { data, error });

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: (fn: () => unknown) => void db.after.push(fn) }));
vi.mock("next-intl/server", () => ({
  getTranslations: async (o: { locale: string }) => (_: string, v: { name: string; listing: string }) =>
    `${o.locale}|${v.name}|${v.listing}`,
}));
vi.mock("@/server/analytics", () => ({ track: vi.fn() }));
vi.mock("./chat-notifications", () => ({ notifyChatMessage: vi.fn() }));
vi.mock("./brands", () => ({ findMembership: async () => db.answers.membership ?? null }));
vi.mock("@/server/db/supabase", () => {
  const client = (who: string) => {
    const query = (on: string) => {
      const q: object = new Proxy(
        {},
        {
          get: (_, key: string) =>
            key === "then"
              ? (done: (a: unknown) => void) =>
                  done(db.answers[`${who}.${on}`] ?? { data: null, error: null })
              : (...args: unknown[]) => {
                  db.calls.push({ client: who, on: `${on}.${key}`, args });
                  return q;
                },
        },
      );
      return q;
    };
    return {
      from: query,
      rpc: async (fn: string, args: unknown) => {
        db.calls.push({ client: who, on: fn, args });
        return db.answers[fn] ?? { data: null, error: null };
      },
    };
  };
  return {
    createUserClient: async () => client("user"),
    createAdminClient: () => client("admin"),
  };
});

import { track } from "@/server/analytics";
import {
  getChat,
  listChats,
  markChatRead,
  postChatResult,
  postChatVideo,
  reportChat,
  requestChatVideo,
  sendChatMessage,
} from "./chats";

const ID = "app-1";
const CLIENT = "11111111-1111-4111-8111-111111111111";
const brand = { id: "u-brand", role: "brand", email: null, status: "active" } as SessionUser;
const creator = { id: "u-creator", role: "creator", email: null, status: "active" } as SessionUser;
const MESSAGE = {
  id: 5,
  chat_id: ID,
  kind: "text",
  side: "brand",
  text: "Salam",
  sender_id: "u-mate",
  client_id: CLIENT,
  email: true,
  created_at: "2026-12-22T10:00:00.123+00:00",
};
const ROW = {
  application_id: ID,
  chat_exists: true,
  opened: true,
  closed: false,
  applied_at: "2026-12-20T08:00:00+00:00",
  applied_text: "Mən",
  campaign_id: "c1",
  title: "Yay",
  deliverables: [],
  name: "X",
  reply_chats: 0,
  reply_minutes: null,
  other_read_at: null,
  unread: 0,
  last_id: null,
} as unknown as InboxRow;

const OPEN = { brand_id: "b1", status: "published", deadline: null };
const asBrand = () => {
  db.answers.membership = { brand_id: "b1", role: "member" };
  set("user.applications", { id: ID, result: null, campaign: OPEN, review: [] });
  set("user.brands", { review_status: "approved" });
};
const asCreator = () => {
  set("user.creators", { id: "k1" });
  set("user.chats", { application_id: ID });
};
const wrote = () => calls().filter((c) => /^chat_(post|read|report|result)$/.test(c.on));

beforeEach(() => {
  db.answers = {};
  db.calls = [];
  db.after = [];
  vi.mocked(track).mockClear();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("who gets in", () => {
  const input = { text: "Salam", client_id: CLIENT };
  it("404 on every call for a person who owns neither side, and nothing is written", async () => {
    asBrand();
    set("user.applications", null); // another brand's application: RLS and the filter return nothing
    for (const user of [brand, creator]) {
      for (const run of [
        () => getChat(user, ID),
        () => sendChatMessage(user, ID, input),
        () => markChatRead(user, ID, { up_to: "5" }),
        () => reportChat(user, ID, { reason: "spam", block: true }),
        () => requestChatVideo(user, ID),
      ])
        await expect(run()).rejects.toMatchObject({ status: 404, message: "errors.notFound.chat" });
    }
    expect(calls().filter((c) => c.client === "admin")).toEqual([]);
  });

  it("a brand has no chat with somebody it did not accept once the listing is over; the creator keeps it", async () => {
    asBrand();
    const closed = { ...OPEN, status: "closed" };
    set("user.applications", {
      id: ID,
      result: "declined",
      campaign: closed,
      review: { status: "declined" },
    });
    await expect(getChat(brand, ID)).rejects.toMatchObject({ status: 404 });
    set("user.applications", {
      id: ID,
      result: "accepted",
      campaign: closed,
      review: { status: "accepted" },
    });
    set("chat_inbox", [ROW]);
    expect(await getChat(brand, ID)).toMatchObject({ id: ID });
    // The list leaves the hidden ones out.
    set("chat_inbox", [ROW, { ...ROW, application_id: "app-2" }]);
    set("user.applications", [
      { id: ID, result: null, campaign: closed, review: null },
      { id: "app-2", result: null, campaign: OPEN, review: null },
    ]);
    expect((await listChats(brand)).chats.map((x) => x.id)).toEqual(["app-2"]);
    asCreator();
    set("user.applications", { result_reason: "expired" });
    set("chat_inbox", [{ ...ROW, result: "declined", closed: true }]);
    expect(await getChat(creator, ID)).toMatchObject({ expired: true });
  });

  it("the ownership check uses the person's own client and their own brand or creator", async () => {
    asBrand();
    await markChatRead(brand, ID, { up_to: "5" });
    expect(calls()).toContainEqual({
      client: "user",
      on: "applications.eq",
      args: ["campaign.brand_id", "b1"],
    });
    asCreator();
    await markChatRead(creator, ID, { up_to: "5" });
    expect(calls()).toContainEqual({ client: "user", on: "chats.eq", args: ["creator_id", "k1"] });
    expect(wrote().map((c) => (c.args as { p_side: string }).p_side)).toEqual(["brand", "creator"]);
  });

  it("a brand that is not approved cannot write or ask, a creator cannot ask", async () => {
    asBrand();
    set("user.brands", { review_status: "pending" });
    await expect(sendChatMessage(brand, ID, input)).rejects.toMatchObject({ status: 403 });
    await expect(requestChatVideo(brand, ID)).rejects.toMatchObject({ status: 403 });
    asCreator();
    await expect(requestChatVideo(creator, ID)).rejects.toMatchObject({ status: 403 });
    expect(wrote()).toEqual([]);
  });
});

describe("sending", () => {
  const input = { text: "Salam", client_id: CLIENT };
  it("writes as the signed-in person, counts it and tells the other side", async () => {
    asBrand();
    set("chat_post", { ...MESSAGE, sender_id: brand.id });
    set("admin.profiles", [{ id: brand.id, full_name: "Nigar Əliyeva" }]);
    const m = await sendChatMessage(brand, ID, input);
    expect(wrote()[0]!.args).toMatchObject({ p_side: "brand", p_sender: brand.id, p_client: CLIENT });
    expect(m).toEqual({
      id: "5",
      kind: "text",
      side: "brand",
      text: "Salam",
      author: "Nigar",
      created_at: "2026-12-22T10:00:00.123Z",
    });
    expect(track).toHaveBeenCalledWith(brand.id, "chat_message_sent", { application_id: ID, side: "brand" });
    expect(db.after).toHaveLength(1);
  });

  it("two retries at once: the message that is there, told once", async () => {
    asCreator();
    set("chat_post", null, { code: "23505" });
    set("admin.chat_messages", { ...MESSAGE, side: "creator", sender_id: creator.id });
    expect(await sendChatMessage(creator, ID, input)).toMatchObject({ id: "5" });
    expect(db.after).toHaveLength(0);
    expect(track).not.toHaveBeenCalled();
  });

  it("refusals are 409 with their code", async () => {
    asCreator();
    set("chat_post", null, { code: "P0001", message: "chat_waiting" });
    await expect(sendChatMessage(creator, ID, input)).rejects.toMatchObject({
      status: 409,
      code: "chat_waiting",
    });
  });
});

describe("reading", () => {
  it("before the migration the feature is off", async () => {
    asBrand();
    set("chat_inbox", null, { code: "PGRST202" });
    expect(await listChats(brand)).toEqual({ enabled: false, chats: [] });
  });

  it("the creator never gets a sender id or a colleague's name", async () => {
    asCreator();
    set("chat_inbox", [ROW]);
    set("user.chat_messages", [MESSAGE]);
    const chat = await getChat(creator, ID);
    expect(JSON.stringify(chat)).not.toMatch(/u-mate|author|sender/);
    expect(chat.messages.map((m) => m.id)).toEqual(["applied", "5"]);
    // Not even read: the column is asked for on the brand's side only.
    expect(calls().some((c) => JSON.stringify(c.args).includes("sender_id"))).toBe(false);
    expect(calls().some((c) => c.client === "admin" && c.on.startsWith("profiles"))).toBe(false);
  });

  it("with `after`: only newer messages, the summary still whole", async () => {
    asBrand();
    set("chat_inbox", [{ ...ROW, unread: 1, can_ask_video: true }]);
    set("admin.chat_messages", [MESSAGE]);
    set("admin.profiles", [{ id: "u-mate", full_name: "Rəşad Quliyev" }]);
    const chat = await getChat(brand, ID, "4");
    expect(chat.messages.map((m) => m.id)).toEqual(["5"]);
    expect(chat.messages[0]!.author).toBe("Rəşad");
    expect(chat).toMatchObject({ unread: 1, closed: false, can_ask_video: true, exists: true });
    expect(calls()).toContainEqual({ client: "admin", on: "chat_messages.gt", args: ["id", "4"] });
  });
});

describe("what the platform writes", () => {
  it("accepting: the message in the creator's language, by first name", async () => {
    set("admin.applications", {
      creator: { display_name: "Aysel Məmmədova", profile: { locale: "ru" } },
      campaign: { title: "Yay" },
    });
    set("chat_result", [{ ...MESSAGE, kind: "accepted" }]);
    await postChatResult({ applicationId: ID, result: "accepted", by: brand.id, start: true });
    expect(db.after).toHaveLength(1);
    expect(wrote()[0]!.args).toMatchObject({ p_result: "accepted", p_text: "ru|Aysel|Yay", p_start: true });
  });

  it("declining: the brand's note, or nothing", async () => {
    set("chat_result", [{ ...MESSAGE, kind: "declined" }]);
    await postChatResult({ applicationId: ID, result: "declined", by: brand.id, note: null, start: false });
    expect(db.after).toHaveLength(0);
    expect(wrote()[0]!.args).toMatchObject({ p_result: "declined", p_text: "", p_start: false });
  });

  it("a failure is logged and never thrown; missing tables and refusals are silent", async () => {
    const result = { applicationId: ID, result: "declined", by: brand.id, start: true } as const;
    for (const code of ["PGRST202", "42883"]) {
      set("chat_result", null, { code });
      await postChatResult(result);
    }
    set("chat_post", null, { code: "P0001", message: "chat_closed" });
    await postChatVideo(ID, creator.id);
    expect(console.warn).not.toHaveBeenCalled();
    set("chat_result", null, { code: "57014" });
    await postChatResult(result);
    expect(console.warn).toHaveBeenCalledOnce();
  });
});
