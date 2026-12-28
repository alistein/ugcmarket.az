import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: () => {} }));

const state = vi.hoisted(() => ({
  /** The brand's row, when the creator already has it. */
  existing: null as { id: string } | null,
  /** Videos already linked to it. */
  linked: [] as string[],
  inserted: [] as { portfolio_brand_id: string; portfolio_item_id: string }[],
  deleted: 0,
  created: [] as string[],
  tracked: [] as unknown[],
}));

vi.mock("@/server/analytics", () => ({
  track: async (_id: string, _event: string, props: unknown) => void state.tracked.push(props),
}));
vi.mock("./creators", () => ({
  getMyCreator: async () => ({
    id: "c1",
    creator_socials: [{ network: "instagram", handle: "Nigar" }],
    portfolio_items: [],
  }),
}));
vi.mock("./portfolio-brands", () => ({
  createPortfolioBrand: async (_user: unknown, _creator: string, handle: string) => {
    state.created.push(handle);
    return "b-new";
  },
}));
// The answer (the whole portfolio) is tested in portfolio-build.test.ts.
vi.mock("./portfolio-build", () => ({ buildPortfolio: () => ({}) }));

/** Any chain of filters, ending in `data`. */
const query = (data: unknown): unknown =>
  new Proxy(() => {}, {
    get: (_t, key) =>
      key === "then" ? (done: (r: unknown) => void) => done({ data, error: null }) : () => query(data),
  });
vi.mock("@/server/db/supabase", () => ({
  createAdminClient: () => ({ from: () => query([]) }),
  createUserClient: async () => ({
    from: (table: string) =>
      table === "portfolio_brands"
        ? query(state.existing)
        : {
            select: () =>
              query(state.linked.map((id) => ({ portfolio_brand_id: "b1", portfolio_item_id: id }))),
            insert: async (rows: typeof state.inserted) => {
              state.inserted.push(...rows);
              return { error: null };
            },
            delete: () => {
              state.deleted++;
              return query(null);
            },
          },
  }),
}));

import { addPortfolioBrand } from "./portfolio";

const add = (instagram: string, item_ids?: string[]) =>
  addPortfolioBrand({ id: "u1" } as Parameters<typeof addPortfolioBrand>[0], { instagram, item_ids });

beforeEach(() =>
  Object.assign(state, { existing: null, linked: [], inserted: [], deleted: 0, created: [], tracked: [] }),
);

describe("addPortfolioBrand", () => {
  it("adds a new brand with its videos", async () => {
    expect(await add("kenvue", ["v1"])).toMatchObject({ brand_id: "b-new" });
    expect(state.created).toEqual(["kenvue"]);
    expect(state.inserted).toEqual([{ portfolio_brand_id: "b-new", portfolio_item_id: "v1" }]);
    expect(state.tracked).toEqual([{ handle: "kenvue", videos: 1 }]);
  });

  it("saves when a video added in the same window has just added the brand", async () => {
    Object.assign(state, { existing: { id: "b1" }, linked: ["v1"] });
    expect(await add("kenvue", ["v1", "v2"])).toMatchObject({ brand_id: "b1" });
    expect(state.inserted).toEqual([{ portfolio_brand_id: "b1", portfolio_item_id: "v2" }]);
    expect(state.created).toEqual([]);
    expect(state.tracked).toEqual([]);
  });

  it("keeps the videos the brand already has", async () => {
    Object.assign(state, { existing: { id: "b1" }, linked: ["old"] });
    await add("kenvue", ["v1"]);
    expect(state.inserted).toEqual([{ portfolio_brand_id: "b1", portfolio_item_id: "v1" }]);
    expect(state.deleted).toBe(0);
  });

  it("still says so when nothing would change", async () => {
    state.existing = { id: "b1" };
    await expect(add("kenvue")).rejects.toMatchObject({ code: "portfolio_brand_exists" });
    await expect(add("kenvue", [])).rejects.toMatchObject({ code: "portfolio_brand_exists" });
  });

  it("refuses the creator's own account", async () => {
    await expect(add("nigar", ["v1"])).rejects.toMatchObject({ code: "portfolio_brand_self" });
  });
});
