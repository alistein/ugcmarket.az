import { beforeEach, describe, expect, it, vi } from "vitest";
import { CampaignFilters } from "@/schemas";
import type { SessionUser } from "@/server/auth";

/**
 * Who gets a listing's pay, and with which client it is read. The database refuses the two pay columns to
 * the public and the user client (scripts/test-rls.sql), so the fake refuses them too, and `*`.
 */
type Row = Record<string, unknown> & { id: string; brand_id: string; status: string };
const db = vi.hoisted(() => ({ rows: [] as unknown[], brand: "b1", payReads: [] as string[][] }));

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/server/analytics", () => ({ track: vi.fn() }));
vi.mock("@/server/seo/indexnow", () => ({ inAllLocales: vi.fn(), submitToIndexNow: vi.fn() }));
vi.mock("./application-results", () => ({ declineUnchosen: vi.fn() }));
vi.mock("./review-reasons", () => ({ rejectReasons: async () => new Map() }));
vi.mock("./brand-inbox", () => ({
  countCampaignView: vi.fn(),
  listingExtras: async () => ({ views: new Map(), unseen: new Map() }),
}));
vi.mock("./brands", () => ({
  getMyBrand: async () => ({ id: db.brand }),
  getPublicBrand: async () => ({ id: "b1" }),
}));
vi.mock("@/server/db/supabase", () => {
  const PAY = ["compensation_value", "compensation_details"];
  const query = (admin: boolean, table: string) => {
    let rows = table === "campaigns" ? [...(db.rows as Row[])] : [];
    let cols = "";
    let one = false;
    let written: object | null = null;
    const q = {
      select: (c = "*") => ((cols = c), q),
      insert: (v: object) => ((written = { id: "new", status: "draft", ...v }), q),
      update: (v: object) => ((rows = rows.map((r) => ({ ...r, ...v }))), (db.rows = rows), q),
      eq: (c: string, v: unknown) => ((rows = rows.filter((r) => r[c] === v)), q),
      in: (c: string, v: unknown[]) => ((rows = rows.filter((r) => v.includes(r[c]))), q),
      gte: () => q,
      order: () => q,
      range: () => q,
      limit: () => q,
      maybeSingle: () => ((one = true), q),
      single: () => ((one = true), q),
      then: (done: (a: unknown) => void) => {
        const names = cols
          .replace(/\([^)]*\)/g, "")
          .split(",")
          .map((c) => c.trim());
        const pay = names.some((c) => c === "*" || PAY.includes(c));
        if (pay && !admin) return done({ data: null, error: { code: "42501" }, count: null });
        const out = (written ? [written as Row] : rows).map((r) =>
          Object.fromEntries(Object.entries(r).filter(([k]) => names.includes("*") || names.includes(k))),
        );
        if (pay) db.payReads.push(out.map((r) => String(r.id)));
        done({ data: one ? (out[0] ?? null) : out, error: null, count: out.length });
      },
    };
    return q;
  };
  const client = (admin: boolean) => ({ from: (t: string) => query(admin, t) });
  return {
    createPublicClient: () => client(false),
    createUserClient: async () => client(false),
    createAdminClient: () => client(true),
  };
});

import {
  type BoardViewer,
  createCampaign,
  duplicateCampaign,
  getOwnCampaign,
  getPublicCampaign,
  listBoard,
  listMyCampaigns,
  updateCampaign,
  viewBrandPage,
} from "./campaigns";

const user = (role: string) => ({ id: `u-${role}`, role }) as unknown as SessionUser;
const OUT: BoardViewer = { user: null, brandId: null, creatorId: null };
const CREATOR: BoardViewer = { user: user("creator"), brandId: null, creatorId: null };
const BRAND: BoardViewer = { user: user("brand"), brandId: "b1", creatorId: null };
const RIVAL: BoardViewer = { user: user("brand"), brandId: "b9", creatorId: null };

const listing = (id: string, brand_id: string, status = "published"): Row => ({
  id,
  brand_id,
  status,
  slug: id,
  title: id,
  description: "Text",
  compensation_type: "money",
  compensation_value: 150,
  compensation_details: "Cash",
  deadline: "2999-01-01",
  archived_at: null,
});
const board = async (v: BoardViewer) =>
  (await listBoard(CampaignFilters.parse({}), v)).items.map((c) => [
    c.id,
    c.compensation_value,
    c.pay_hidden,
  ]);

beforeEach(() => {
  db.rows = [
    listing("l1", "b1"),
    listing("l2", "b2"),
    listing("l3", "b1", "draft"),
    listing("l4", "b2", "draft"),
  ];
  db.brand = "b1";
  db.payReads = [];
});

describe("pay on public listings", () => {
  it("is never read for signed-out visitors", async () => {
    expect(await board(OUT)).toEqual([
      ["l1", null, "signed_out"],
      ["l2", null, "signed_out"],
    ]);
    expect(await getPublicCampaign("l1")).toMatchObject({
      compensation_value: null,
      compensation_details: null,
      pay_hidden: "signed_out",
    });
    expect((await viewBrandPage("x", OUT))!.listings[0]!.compensation_value).toBeNull();
    expect(db.payReads).toEqual([]);
  });

  it("is read only for a brand's own listings", async () => {
    expect(await board(BRAND)).toEqual([
      ["l1", 150, null],
      ["l2", null, "brand"],
    ]);
    expect(await getPublicCampaign("l1", RIVAL)).toMatchObject({
      compensation_value: null,
      pay_hidden: "brand",
    });
    expect(db.payReads).toEqual([["l1"]]);
  });

  it("is shown to creators, on published listings only", async () => {
    expect(await board(CREATOR)).toEqual([
      ["l1", 150, null],
      ["l2", 150, null],
    ]);
    expect(await getPublicCampaign("l1", CREATOR)).toMatchObject({ compensation_details: "Cash" });
    expect(await getPublicCampaign("l3", CREATOR)).toBeNull();
    expect(db.payReads.flat()).not.toContain("l3");
  });
});

describe("pay on the brand's own listings", () => {
  it("comes with the list and the listing, in any status", async () => {
    expect((await listMyCampaigns(user("brand"))).map((c) => [c.id, c.compensation_value])).toEqual([
      ["l1", 150],
      ["l3", 150],
    ]);
    expect(await getOwnCampaign(user("brand"), "l3")).toMatchObject({ compensation_value: 150, title: "l3" });
    expect(db.payReads.flat().every((id) => id === "l1" || id === "l3")).toBe(true);
  });

  it("is not read for another brand's listing", async () => {
    await expect(getOwnCampaign(user("brand"), "l4")).rejects.toMatchObject({ status: 404 });
    expect(db.payReads).toEqual([]);
  });

  it("comes back after create, edit and duplicate", async () => {
    const pay = { compensation_value: 70, compensation_details: "New" };
    expect(await createCampaign(user("brand"), pay as never)).toMatchObject(pay);
    expect(await updateCampaign(user("brand"), "l3", pay as never)).toMatchObject(pay);
    expect(await duplicateCampaign(user("brand"), "l3")).toMatchObject({ id: "new", ...pay });
  });
});

describe("follower levels on a 10K+ listing", () => {
  it("10K+ applies, 5K+ applies with a note, lower or without an account cannot", async () => {
    const { isBelowApplyLevel, isBelowMin } = await import("./campaigns");
    const state = (n: number | null) =>
      isBelowApplyLevel(n, 10_000) ? "no" : isBelowMin(n, 10_000) ? "note" : "yes";
    expect([10_000, 9_999, 5_000, 4_999, 0, null].map(state)).toEqual([
      "yes",
      "note",
      "note",
      "no",
      "no",
      "no",
    ]);
    expect(isBelowApplyLevel(null, 1_000)).toBe(false);
    expect(isBelowApplyLevel(0, 0)).toBe(false);
  });
});
