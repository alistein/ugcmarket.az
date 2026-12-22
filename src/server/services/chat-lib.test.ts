import { describe, expect, it } from "vitest";
import {
  applicationMessage,
  chatRefusal,
  colleagueName,
  type InboxRow,
  replyTime,
  storable,
  toMessage,
  toSummary,
} from "./chat-lib";

const ROW: InboxRow = {
  application_id: "a1",
  chat_exists: true,
  opened: true,
  closed: false,
  applied_at: "2026-12-20T08:00:00.123456+00:00",
  applied_text: " Salam ",
  bid_amount: null,
  result: null,
  post_url: null,
  campaign_id: "c1",
  title: "Yay",
  compensation_type: "money",
  compensation_value: 150,
  currency: "AZN",
  gift_type: "none",
  deliverables: [{ format: "reels", count: 1 }],
  deadline: "2026-12-30",
  name: "Nur Kafe",
  avatar_url: null,
  instagram: "@nurkafe",
  reply_chats: 5,
  reply_minutes: 45,
  other_read_at: "2026-12-22T10:00:00.1+00:00",
  unread: 2,
  can_ask_video: false,
  last_id: 12,
  last_kind: "text",
  last_side: "brand",
  last_text: "Sabah?",
  last_author: "Nigar Əliyeva",
  last_at: "2026-12-22T10:00:00.12+00:00",
};

describe("reply time", () => {
  it("needs five chats and says nothing slower than a day", () => {
    expect(replyTime(4, 10)).toBeNull();
    expect(replyTime(5, null)).toBeNull();
    expect([0, 60, 61, 240, 241, 660, 661].map((m) => replyTime(5, m))).toEqual([
      "hour",
      "hour",
      "hours",
      "hours",
      "day",
      "day",
      null,
    ]);
  });
});

describe("messages", () => {
  const row = { id: 7, kind: "text", side: "brand", text: "x", created_at: "2026-12-22T10:00:00+00:00" };
  it("names the colleague for the team only, by first name", () => {
    expect(toMessage(row, "brand", "Nigar Əliyeva").author).toBe("Nigar");
    expect(toMessage(row, "creator", "Nigar Əliyeva")).not.toHaveProperty("author");
    expect(toMessage({ ...row, side: "creator" }, "brand", "Aysel")).not.toHaveProperty("author");
    expect(colleagueName("  ")).toBeUndefined();
  });
  it("never passes the sender's id on", () => {
    expect(JSON.stringify(toMessage({ ...row, sender_id: "u-1" }, "brand", "Nigar"))).not.toContain("u-1");
  });
  it("one date format, so seen marks compare as text", () => {
    const read = toSummary(ROW, "creator").other_read_at!;
    expect(read).toBe("2026-12-22T10:00:00.100Z");
    expect(toMessage({ ...row, created_at: "2026-12-22T10:00:00.1+00:00" }, "creator").created_at).toBe(read);
    expect(toSummary(ROW, "creator").messages[0]!.created_at > read).toBe(true);
  });
  it("the application's own message, when there is one", () => {
    expect(applicationMessage(ROW)).toMatchObject({
      id: "applied",
      side: "creator",
      text: "Salam",
      application: true,
    });
    expect(applicationMessage({ ...ROW, applied_text: "  " })).toBeNull();
  });
  it("drops what Postgres cannot store, keeps emoji", () => {
    expect(storable("a\0b \uD83D ok 🙂 ")).toBe("ab  ok 🙂");
    expect(storable("\0")).toBe("");
  });
});

describe("summary", () => {
  it("creator: no author, no video button; waits until the brand opened it", () => {
    const s = toSummary(ROW, "creator");
    expect(s).toMatchObject({ waiting: false, unread: 2, instagram: "nurkafe", reply_time: "hour" });
    expect(s).not.toHaveProperty("can_ask_video");
    expect(JSON.stringify(s)).not.toContain("Nigar");
    expect(toSummary({ ...ROW, opened: false }, "creator").waiting).toBe(true);
    // Declined and never opened: closed, not waiting.
    expect(toSummary({ ...ROW, opened: false, closed: true }, "creator").waiting).toBe(false);
  });
  it("brand: the colleague's name and the video button", () => {
    const s = toSummary({ ...ROW, can_ask_video: true }, "brand");
    expect(s.can_ask_video).toBe(true);
    expect(s).not.toHaveProperty("waiting");
    expect(s.messages[0]!.author).toBe("Nigar");
  });
  it("a bid listing's pay is the creator's own price", () => {
    const bid = { ...ROW, compensation_type: "bid", compensation_value: null, bid_amount: 200 };
    expect(toSummary(bid, "brand").listing).toMatchObject({
      compensation_type: "bid",
      compensation_value: 200,
    });
  });
  it("no chat yet: the application's message stands for the last one", () => {
    const none = { ...ROW, last_id: null, last_kind: null, last_side: null, last_text: null, last_at: null };
    expect(toSummary(none, "brand").messages.map((m) => m.id)).toEqual(["applied"]);
    expect(toSummary({ ...none, applied_text: null }, "brand").messages).toEqual([]);
  });
});

describe("refusals", () => {
  it("become the API's errors", () => {
    for (const code of ["chat_closed", "chat_waiting", "chat_too_fast", "chat_too_many", "chat_asked"])
      expect(chatRefusal({ code: "P0001", message: code })).toMatchObject({
        status: 409,
        code,
        message: `errors.${code}`,
      });
    expect(chatRefusal({ code: "P0001", message: "chat_not_found" })).toMatchObject({
      status: 404,
      message: "errors.notFound.chat",
    });
    expect(chatRefusal({ code: "P0001", message: "chat_bad_result" })).toBeNull();
    expect(chatRefusal({ code: "23505", message: "chat_closed" })).toBeNull();
    expect(chatRefusal(null)).toBeNull();
  });
});
