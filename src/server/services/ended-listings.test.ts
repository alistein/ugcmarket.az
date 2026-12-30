import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  campaigns: [] as Record<string, unknown>[],
  applications: [] as Record<string, unknown>[],
  application_result_emails: [] as Record<string, unknown>[],
  after: [] as (() => unknown)[],
}));

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: (fn: () => unknown) => void db.after.push(fn) }));
vi.mock("@/server/analytics", () => ({ track: vi.fn(), trackException: vi.fn() }));
vi.mock("./application-results", () => ({ declineExpired: vi.fn(), emailResult: vi.fn() }));
vi.mock("./campaigns", () => ({
  bakuToday: (d = new Date("2026-12-30T05:00:00Z")) =>
    d.toLocaleDateString("en-CA", { timeZone: "Asia/Baku" }),
}));
vi.mock("@/server/db/supabase", () => {
  const at = (r: Row, path: string) =>
    path.split(".").reduce<unknown>((v, k) => (v as Row | null | undefined)?.[k], r);
  const from = (table: "campaigns" | "applications" | "application_result_emails") => {
    const tests: ((r: Row) => boolean)[] = [];
    let values: Row | null = null;
    const where = (fn: (r: Row) => boolean) => (tests.push(fn), q);
    const q = {
      select: () => q,
      order: () => q,
      update: (v: Row) => ((values = v), q),
      eq: (c: string, v: unknown) => where((r) => at(r, c) === v),
      is: (c: string, v: null) => where((r) => at(r, c) === v),
      in: (c: string, v: unknown[]) => where((r) => v.includes(at(r, c))),
      lt: (c: string, v: string) => where((r) => String(at(r, c)) < v),
      gte: (c: string, v: string) => where((r) => String(at(r, c)) >= v),
      then: (done: (a: unknown) => void) => {
        const rows = db[table].filter((r) => tests.every((t) => t(r)));
        if (values) rows.forEach((r) => Object.assign(r, values));
        done({ data: rows, error: null });
      },
    };
    return q;
  };
  return { createAdminClient: () => ({ from }) };
});

import { trackException } from "@/server/analytics";
import { declineExpired, emailResult } from "./application-results";
import { closeEndedListings, emailExpired } from "./ended-listings";

const listing = (id: string, deadline: string, status = "published", review_status = "approved") => {
  const c = { id, brand_id: "b", status, deadline, brand: { profile_id: "u", review_status } };
  db.campaigns.push(c);
  return c;
};
const status = (id: string) => db.campaigns.find((c) => c.id === id)!.status;
const declinedIn = () =>
  vi
    .mocked(declineExpired)
    .mock.calls.map(([id]) => id)
    .sort();

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-30T05:00:00Z") });
  db.campaigns = [];
  db.applications = [];
  db.application_result_emails = [];
  db.after = [];
  vi.mocked(declineExpired).mockReset().mockResolvedValue(2);
  vi.mocked(emailResult).mockReset().mockResolvedValue(true);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("closing listings that ended", () => {
  it("only past their last day, live or paused, of approved brands", async () => {
    listing("yesterday", "2026-12-29");
    listing("paused", "2026-12-01", "paused");
    listing("today", "2026-12-30");
    listing("draft", "2026-12-01", "draft");
    listing("unapproved", "2026-12-01", "published", "pending");
    expect(await closeEndedListings()).toEqual({ listings: 2, declined: 4, failed: 0 });
    expect(declinedIn()).toEqual(["paused", "yesterday"]);
    expect(["yesterday", "paused", "today", "draft", "unapproved"].map(status)).toEqual([
      "closed",
      "closed",
      "published",
      "draft",
      "published",
    ]);
  });

  it("finishes one that is closed already but still has somebody waiting", async () => {
    const c = listing("c", "2026-12-20", "closed");
    listing("done", "2026-12-20", "closed");
    db.applications = [
      { id: "a1", result: null, campaign: c },
      { id: "a2", result: null, campaign: c },
    ];
    expect(await closeEndedListings()).toEqual({ listings: 0, declined: 2, failed: 0 });
    expect(declinedIn()).toEqual(["c"]);
  });

  it("one that fails stays open for tomorrow and does not stop the others", async () => {
    listing("bad", "2026-12-28");
    listing("good", "2026-12-29");
    vi.mocked(declineExpired).mockImplementation(async (id) => {
      if (id === "bad") throw new Error("down");
      return 1;
    });
    expect(await closeEndedListings()).toEqual({ listings: 1, declined: 1, failed: 1 });
    expect([status("bad"), status("good")]).toEqual(["published", "closed"]);
    expect(trackException).toHaveBeenCalled();
  });
});

describe("the e-mails", () => {
  const app = (id: string, deadline: string, p: Row = {}) =>
    db.applications.push({
      id,
      result: "declined",
      result_reason: "expired",
      result_at: "2026-12-30T05:00:00.000Z",
      campaign: { deadline },
      ...p,
    });

  it("go to listings of the last 14 days, once, also those an earlier run left", async () => {
    app("fresh", "2026-12-29");
    app("left-yesterday", "2026-12-28", { result_at: "2026-12-29T05:00:00.000Z" });
    app("edge", "2026-12-16");
    app("old-listing", "2026-12-15");
    app("too-late", "2026-12-26", { result_at: "2026-12-26T05:00:00.000Z" });
    app("by-brand", "2026-12-29", { result_reason: "price" });
    app("sent", "2026-12-29");
    db.application_result_emails = [{ application_id: "sent", result: "declined" }];
    expect(await emailExpired()).toBe(3);
    expect(vi.mocked(emailResult).mock.calls.map(([id]) => id)).toEqual(["fresh", "left-yesterday", "edge"]);
  });
});
