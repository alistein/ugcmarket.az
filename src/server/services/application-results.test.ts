import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/server/auth";

type Row = Record<string, unknown>;
type Op = { table: string; kind: "read" | "update" | "upsert"; ids: string[]; values?: Row };

/** A small database: three tables, the filters the services use, at most 1000 rows an answer, and failures. */
const db = vi.hoisted(() => ({
  applications: [] as Record<string, unknown>[],
  reviews: [] as Record<string, unknown>[],
  campaigns: [] as Record<string, unknown>[],
  /** Columns the database does not have yet. */
  absent: [] as string[],
  fail: (() => false) as (op: Op) => boolean,
  /** Runs before a write: what a colleague does at the same moment. */
  before: (() => {}) as (op: Op) => void,
  brand: { id: "b1", review_status: "approved" } as Record<string, unknown>,
  after: [] as (() => unknown)[],
}));

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: (fn: () => unknown) => void db.after.push(fn) }));
vi.mock("@/server/analytics", () => ({ track: vi.fn() }));
vi.mock("@/server/emails/log", () => ({ sendSystemEmail: vi.fn() }));
vi.mock("@/server/emails/application-result", () => ({ buildApplicationResult: vi.fn() }));
vi.mock("./selection-counts", () => ({ selectionCounts: vi.fn() }));
vi.mock("./chats", () => ({ hasOpenChat: vi.fn(), postChatResult: vi.fn() }));
vi.mock("./brands", () => ({
  getMyBrand: async () => db.brand,
  findMembership: vi.fn(),
  getPublicBrand: vi.fn(),
}));
vi.mock("@/server/seo/indexnow", () => ({ inAllLocales: vi.fn(), submitToIndexNow: vi.fn() }));
vi.mock("./posts", () => ({ readApplicationPosts: vi.fn() }));
vi.mock("./creator-signals", () => ({ signalApplicationsOpened: vi.fn() }));
vi.mock("@/server/db/supabase", () => {
  const from = (table: string) => {
    const rows =
      { applications: db.applications, application_reviews: db.reviews, campaigns: db.campaigns }[table] ??
      [];
    const tests: ((r: Row) => boolean)[] = [];
    let kind: Op["kind"] = "read";
    let values: Row[] = [];
    let ignore = false;
    let one = false;
    let cap = 1000;
    let columns = "";
    const where = (fn: (r: Row) => boolean) => (tests.push(fn), q);
    const idOf = (r: Row) => String(r.id ?? r.application_id);
    const run = () => {
      const used = [columns, ...values.flatMap((v) => Object.keys(v)), ...filters].join(" ");
      if (db.absent.some((c) => new RegExp(`\\b${c}\\b`).test(used)))
        return { data: null, error: { code: "42703" } };
      const matching = () => rows.filter((r) => tests.every((t) => t(r)));
      const op: Op = {
        table,
        kind,
        ids: kind === "upsert" ? values.map(idOf) : matching().map(idOf),
        values: values[0],
      };
      if (kind !== "read") db.before(op);
      if (db.fail(op)) return { data: null, error: { code: "XX000", message: "down" } };
      let out: Row[];
      if (kind === "upsert") {
        out = values.flatMap((v) => {
          const old = rows.find((r) => idOf(r) === idOf(v));
          if (old && ignore) return [];
          if (old) return [Object.assign(old, v)];
          const made = { status: "new", note: null, seen_at: null, ...v };
          rows.push(made);
          return [made];
        });
      } else {
        out = matching();
        if (kind === "update") out.forEach((r) => Object.assign(r, values[0]));
        else out = [...out].sort((a, b) => (idOf(a) < idOf(b) ? -1 : 1)).slice(0, Math.min(cap, 1000));
      }
      const data = out.map((r) => ({
        ...r,
        ...(table === "applications" && {
          review: db.reviews.find((x) => x.application_id === r.id) ?? null,
          campaign: db.campaigns.find((x) => x.id === r.campaign_id) ?? null,
        }),
      }));
      return { data: one ? (data[0] ?? null) : data, error: null };
    };
    const filters: string[] = [];
    const q = {
      select: (c: string) => ((columns = c), q),
      update: (v: Row) => ((kind = "update"), (values = [v]), q),
      upsert: (v: Row | Row[], o?: { ignoreDuplicates?: boolean }) => (
        (kind = "upsert"),
        (values = [v].flat()),
        (ignore = !!o?.ignoreDuplicates),
        q
      ),
      eq: (c: string, v: unknown) => (c.includes(".") ? q : where((r) => r[c] === v)),
      in: (c: string, v: unknown[]) => where((r) => v.includes(r[c])),
      gt: (c: string, v: string) => where((r) => String(r[c]) > v),
      is: (c: string, v: null) => (filters.push(c), where((r) => r[c] === v)),
      not: (c: string, _: "is", v: null) => (filters.push(c), where((r) => r[c] !== v)),
      or: (f: string) => {
        const not = /^result\.is\.null,result\.neq\.(\w+)$/.exec(f)![1];
        return (filters.push("result"), where((r) => r.result !== not));
      },
      order: () => q,
      limit: (n: number) => ((cap = n), q),
      maybeSingle: () => ((one = true), q),
      single: () => ((one = true), q),
      then: (done: (a: unknown) => void) => done(run()),
    };
    return q;
  };
  return { createUserClient: async () => ({ from }), createAdminClient: () => ({ from }) };
});

import { track } from "@/server/analytics";
import { declineExpired, declineUnchosen } from "./application-results";
import { updateApplicationReview } from "./brand-inbox";
import { changeCampaignStatus } from "./campaigns";
import { postChatResult } from "./chats";

const user = { id: "u1", role: "brand", email: null, status: "active" } as SessionUser;
const add = (id: string, status: string | null = null, result: string | null = null) => {
  db.applications.push({ id, campaign_id: "c1", result, result_reason: null, result_note: null });
  if (status) db.reviews.push({ application_id: id, status, note: null, seen_at: "2026-12-20" });
};
const app = (id: string) => db.applications.find((a) => a.id === id)!;
const review = (id: string) => db.reviews.find((r) => r.application_id === id);
/** Who was told, in the chat. The e-mail is queued together with it. */
const told = () => {
  const posts = vi.mocked(postChatResult).mock.calls.map(([c]) => `${c.applicationId}:${c.result}`);
  expect(db.after).toHaveLength(posts.length);
  return posts.sort();
};
const isResultWrite = (op: Op) => op.table === "applications" && op.kind === "update";

beforeEach(() => {
  db.applications = [];
  db.reviews = [];
  db.campaigns = [{ id: "c1", brand_id: "b1", status: "published", archived_at: null, slug: null }];
  db.absent = [];
  db.fail = () => false;
  db.before = () => {};
  db.brand = { id: "b1", review_status: "approved" };
  db.after = [];
  vi.mocked(postChatResult).mockClear();
  vi.mocked(track).mockClear();
});

describe("closing a listing", () => {
  it("declines and tells everyone without a result, and nobody else", async () => {
    add("new");
    add("seen", "new");
    add("contacted", "contacted");
    add("accepted", "accepted", "accepted");
    add("accepted-untold", "accepted");
    add("told", "declined", "declined");
    expect(await declineUnchosen(user, "c1")).toBe(3);
    expect(told()).toEqual(["contacted:declined", "new:declined", "seen:declined"]);
    expect(app("new")).toMatchObject({ result: "declined", result_reason: "filled" });
    expect(review("new")).toMatchObject({ status: "declined", status_by: "u1" });
    expect(app("accepted")).toMatchObject({ result: "accepted" });
    expect(app("accepted-untold")).toMatchObject({ result: null });
    expect(review("accepted-untold")).toMatchObject({ status: "accepted" });
    expect(vi.mocked(postChatResult).mock.calls[0]![0]).toMatchObject({ start: false });
  });

  it("tells a creator the team declined and nobody told", async () => {
    add("a", "declined");
    expect(await declineUnchosen(user, "c1")).toBe(1);
    expect(told()).toEqual(["a:declined"]);
  });

  it("a second call tells nobody twice", async () => {
    add("a");
    add("b", "new");
    await declineUnchosen(user, "c1");
    expect(await declineUnchosen(user, "c1")).toBe(0);
    expect(told()).toEqual(["a:declined", "b:declined"]);
  });

  it("failed on some creators: the others are told, the error is thrown, a retry finishes only the rest", async () => {
    for (let i = 0; i < 25; i++) add(`a${String(i).padStart(2, "0")}`);
    db.fail = (op) => isResultWrite(op) && ["a03", "a17"].includes(op.ids[0]!);
    await expect(declineUnchosen(user, "c1")).rejects.toMatchObject({ code: "XX000" });
    expect(told()).toHaveLength(23);
    expect(review("a03")).toMatchObject({ status: "declined" });
    expect(app("a03")).toMatchObject({ result: null });

    db.fail = () => false;
    expect(await declineUnchosen(user, "c1")).toBe(2);
    expect(new Set(told()).size).toBe(25);
    expect(told()).toHaveLength(25);
  });

  it("failed on the team's statuses: nobody is told yet, a retry tells everyone", async () => {
    add("a");
    add("b", "new");
    db.fail = (op) => op.table === "application_reviews" && op.kind === "update";
    await expect(declineUnchosen(user, "c1")).rejects.toMatchObject({ code: "XX000" });
    expect(told()).toEqual([]);
    db.fail = () => false;
    await declineUnchosen(user, "c1");
    expect(told()).toEqual(["a:declined", "b:declined"]);
  });

  it("someone accepted while it runs stays accepted", async () => {
    add("a", "new");
    add("b", "new");
    add("c");
    db.before = (op) => {
      if (op.table !== "application_reviews") return;
      Object.assign(review("a")!, { status: "accepted" });
      if (!review("c")) add("c", "accepted");
    };
    await declineUnchosen(user, "c1");
    expect(told()).toEqual(["b:declined"]);
    expect(review("a")).toMatchObject({ status: "accepted" });
    expect(review("c")).toMatchObject({ status: "accepted" });
  });

  it("told between the read and the write: left alone", async () => {
    add("a", "new");
    db.before = (op) => {
      if (isResultWrite(op)) app("a").result = "accepted";
    };
    expect(await declineUnchosen(user, "c1")).toBe(0);
    expect(told()).toEqual([]);
    expect(app("a")).toMatchObject({ result: "accepted" });
  });

  it("reaches everyone past the 1000 rows of one answer", async () => {
    for (let i = 0; i < 2300; i++) add(`a${String(i).padStart(5, "0")}`);
    expect(await declineUnchosen(user, "c1")).toBe(2300);
    expect(db.applications.every((a) => a.result === "declined")).toBe(true);
  });

  it("before the results migration only the team's status changes; before the inbox one nothing", async () => {
    add("a", "new");
    add("b", "accepted");
    db.absent = ["result"];
    expect(await declineUnchosen(user, "c1")).toBe(0);
    expect(review("a")).toMatchObject({ status: "declined" });
    expect(review("b")).toMatchObject({ status: "accepted" });
    Object.assign(review("a")!, { status: "new" });
    db.absent = ["result", "application_reviews"];
    expect(await declineUnchosen(user, "c1")).toBe(0);
    expect(review("a")).toMatchObject({ status: "new" });
    expect(told()).toEqual([]);
  });
});

describe("a listing that ended by itself", () => {
  it("declines everyone without an answer, shortlisted too, in nobody's name and without an e-mail yet", async () => {
    add("a", "new");
    add("b", "shortlisted");
    add("c");
    add("in", "accepted", "accepted");
    add("in-untold", "accepted");
    add("told", "declined", "declined");
    expect(await declineExpired("c1")).toBe(3);
    for (const id of ["a", "b", "c"]) {
      expect(app(id)).toMatchObject({ result: "declined", result_reason: "expired" });
      expect(review(id)).toMatchObject({ status: "declined", status_by: null });
    }
    expect(app("told")).toMatchObject({ result_reason: null });
    expect(app("in-untold")).toMatchObject({ result: null });
    expect(db.after).toEqual([]); // the e-mails are the caller's
    expect(vi.mocked(postChatResult).mock.calls[0]![0]).toMatchObject({ by: null, start: false });
    expect(await declineExpired("c1")).toBe(0);
  });

  it("closed by the brand after the deadline: the time ran out, nobody was chosen instead", async () => {
    add("a", "new");
    db.campaigns[0]!.deadline = "2020-01-01";
    await changeCampaignStatus(user, "c1", { status: "closed" });
    expect(app("a")).toMatchObject({ result: "declined", result_reason: "expired" });
    expect(told()).toEqual(["a:declined"]);
  });
});

describe("answering on a listing that is over", () => {
  const over = { status: 409, code: "application_over", message: "errors.application_over" };

  it.each([
    ["ended", { status: "published", deadline: "2020-01-01" }],
    ["closed", { status: "closed", deadline: null }],
  ])("%s: an undecided or declined creator can no longer be answered", async (_, listing) => {
    Object.assign(db.campaigns[0]!, listing);
    add("a", "new");
    add("b", "declined", "declined");
    for (const id of ["a", "b"])
      for (const input of [
        { brand_status: "accepted" },
        { brand_status: "shortlisted" },
        { brand_note: "x" },
      ] as const)
        await expect(updateApplicationReview(user, id, input)).rejects.toMatchObject(over);
    expect(review("a")).toMatchObject({ status: "new", note: null });
    expect(told()).toEqual([]);
  });

  it("an accepted one can still be noted and declined, not put back among the undecided", async () => {
    db.campaigns[0]!.status = "closed";
    add("a", "accepted", "accepted");
    await updateApplicationReview(user, "a", { brand_note: "Yaxşı" });
    expect(review("a")).toMatchObject({ note: "Yaxşı" });
    await expect(updateApplicationReview(user, "a", { brand_status: "new" })).rejects.toMatchObject(over);
    await updateApplicationReview(user, "a", { brand_status: "declined", decline_reason: "other" });
    expect(told()).toEqual(["a:declined"]);
  });
});

describe("the close button", () => {
  const close = () => changeCampaignStatus(user, "c1", { status: "closed" });

  it("failed after the listing was closed: pressing it again tells the rest", async () => {
    add("a");
    add("b");
    db.fail = (op) => isResultWrite(op) && op.ids[0] === "b";
    await expect(close()).rejects.toMatchObject({ code: "XX000" });
    expect(db.campaigns[0]).toMatchObject({ status: "closed" });
    // The change itself is counted although telling the creators failed.
    expect(track).toHaveBeenCalledWith("u1", "campaign_status_changed", expect.anything());
    db.fail = () => false;
    await close();
    expect(told()).toEqual(["a:declined", "b:declined"]);
  });

  it("a brand that is not approved closes the listing and declines nobody; approved, it can", async () => {
    add("a", "new");
    db.brand = { id: "b1", review_status: "rejected" };
    expect(await close()).toMatchObject({ status: "closed" });
    expect(review("a")).toMatchObject({ status: "new" });
    expect(told()).toEqual([]);
    db.brand = { id: "b1", review_status: "approved" };
    await close();
    expect(told()).toEqual(["a:declined"]);
  });
});

describe("accepting and declining one", () => {
  const accept = { brand_status: "accepted" } as const;
  const decline = { brand_status: "declined", decline_reason: "price", decline_note: "Sağ olun" } as const;

  it("tells the creator once, however often it is chosen", async () => {
    add("a", "new");
    expect(await updateApplicationReview(user, "a", accept)).toMatchObject({
      brand_status: "accepted",
      result: "accepted",
    });
    await updateApplicationReview(user, "a", accept);
    expect(told()).toEqual(["a:accepted"]);
  });

  it("the status was saved and the creator not told: choosing again finishes it", async () => {
    add("a", "new");
    db.fail = isResultWrite;
    await expect(updateApplicationReview(user, "a", decline)).rejects.toMatchObject({ code: "XX000" });
    expect(review("a")).toMatchObject({ status: "declined" });
    expect(told()).toEqual([]);
    db.fail = () => false;
    await updateApplicationReview(user, "a", decline);
    expect(told()).toEqual(["a:declined"]);
    expect(app("a")).toMatchObject({ result: "declined", result_reason: "price", result_note: "Sağ olun" });
  });

  it("a brand that is not approved is refused, and nothing is saved", async () => {
    add("a", "new");
    for (const review_status of ["pending", "rejected"]) {
      db.brand = { id: "b1", review_status };
      for (const input of [accept, decline])
        await expect(updateApplicationReview(user, "a", input)).rejects.toMatchObject({
          status: 409,
          code: "brand_not_approved",
          message: "errors.brand_not_approved",
        });
    }
    expect(review("a")).toMatchObject({ status: "new" });
    expect(app("a")).toMatchObject({ result: null });
    expect(told()).toEqual([]);
  });

  it.each(["approved", "rejected"])(
    "back to new takes the answer back too (%s brand)",
    async (review_status) => {
      db.brand = { id: "b1", review_status };
      add("a", "accepted", "accepted");
      expect(await updateApplicationReview(user, "a", { brand_status: "new" })).toMatchObject({
        brand_status: "new",
        result: null,
      });
      expect(app("a")).toMatchObject({ result: null });
      expect(told()).toEqual([]);
    },
  );

  it("back to new fails: the team never sees new while the creator sees accepted", async () => {
    add("a", "accepted", "accepted");
    db.fail = isResultWrite;
    await expect(updateApplicationReview(user, "a", { brand_status: "new" })).rejects.toBeTruthy();
    expect(review("a")).toMatchObject({ status: "accepted" });
    expect(app("a")).toMatchObject({ result: "accepted" });
  });

  it("a note alone leaves the result alone", async () => {
    add("a", "accepted", "accepted");
    db.brand = { id: "b1", review_status: "rejected" };
    const saved = await updateApplicationReview(user, "a", { brand_note: "Zəng et" });
    expect(saved).toMatchObject({ brand_status: "accepted", brand_note: "Zəng et" });
    expect(saved).not.toHaveProperty("result");
    expect(app("a")).toMatchObject({ result: "accepted" });
  });
});
