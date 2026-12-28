import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("@/server/analytics", () => ({ track: async () => {} }));

const state = vi.hoisted(() => ({
  check: null as unknown,
  inserted: [] as Record<string, unknown>[],
  /** Brands already in the portfolio: Instagram username → id. */
  brands: new Map<string, string>(),
  added: [] as Record<string, unknown>[],
  filed: [] as unknown[],
  account: null as unknown,
  brandError: null as { code: string; message: string } | null,
}));

vi.mock("@/server/db/supabase", () => ({
  createUserClient: async () => ({
    from: () => ({
      insert: (row: Record<string, unknown>) => {
        state.inserted.push(row);
        return { select: () => ({ single: async () => ({ data: { id: "new", ...row }, error: null }) }) };
      },
    }),
  }),
  createAdminClient: () => ({
    from: (table: string) => ({
      upsert: async () => ({ error: null }),
      // brand_contacts: the account is not on UGCMarket.
      select: () => ({ ilike: async () => ({ data: [], error: null }) }),
      insert: (row: Record<string, unknown>) => {
        if (table === "portfolio_brands") state.added.push(row);
        const { brandError: error } = state;
        return { select: () => ({ single: async () => ({ data: error ? null : { id: "b-new" }, error }) }) };
      },
    }),
  }),
  createPublicClient: () => ({}),
}));
vi.mock("./social-stats", async (original) => ({
  ...(await original<typeof import("./social-stats")>()),
  checkPost: async () => state.check,
  savePostStats: async () => {},
  lookupAccount: async () => {
    if (state.account instanceof Error) throw state.account;
    return { value: state.account, source: "fake", fetched_at: "2026-12-28T10:00:00Z" };
  },
}));
vi.mock("./portfolio-links", async (original) => ({
  ...(await original<typeof import("./portfolio-links")>()),
  portfolioBrandHandles: async () => state.brands,
  fileNewItem: async (_db: unknown, _creator: string, _item: string, to: unknown) => {
    state.filed.push(to);
  },
}));

import { savePortfolioPost } from "./creators";

type Me = Parameters<typeof savePortfolioPost>[1];

const user = { id: "u1" } as Parameters<typeof savePortfolioPost>[0];

const url = "https://www.instagram.com/reel/DgIeBSXoR72/";
const link = { url, network: "instagram" as const, account: null, shared: false };
const read = (owner_handle: string, coauthors: string[] = []) => ({
  status: "ok",
  value: { owner_handle, coauthors },
  source: "fake",
  fetched_at: "2026-12-28T10:00:00Z",
});
/** A creator @nigar; `owner`: the account of a post already in the portfolio under `url`. */
const me = (owner?: string) =>
  ({
    id: "c1",
    review_status: "approved",
    creator_socials: [{ network: "instagram", handle: "Nigar" }],
    portfolio_items: owner
      ? [
          {
            id: "old",
            url,
            network: "instagram",
            title: null,
            position: 0,
            portfolio_item_stats: { owner_handle: owner },
          },
        ]
      : [],
  }) as unknown as Me;

beforeEach(() => {
  state.inserted = [];
  state.check = read("brand.az");
  state.brands = new Map();
  state.added = [];
  state.filed = [];
  state.account = { name: "Brand AZ | Kosmetika", avatar_url: "https://x/brand.jpg" };
  state.brandError = null;
});

describe("whose post can go where", () => {
  it("the portfolio takes a post on a brand's account", async () => {
    const r = await savePortfolioPost(user, me(), link);
    expect(r).toMatchObject({ created: true, item: { url } });
    expect(state.inserted).toHaveLength(1);
  });

  it("also when the post can't be read now and its link names the brand", async () => {
    state.check = { status: "unavailable", error: "402" };
    await savePortfolioPost(user, me(), { ...link, account: "brand.az" });
    expect(state.inserted).toHaveLength(1);
  });

  it.each(["private", "not_found"])("a %s post is still refused", async (status) => {
    state.check = { status };
    await expect(savePortfolioPost(user, me(), link)).rejects.toMatchObject({ code: `portfolio_${status}` });
    expect(state.inserted).toHaveLength(0);
  });

  it("an accepted application still needs the creator's own or a Collab post", async () => {
    const forApplication = { forApplication: true };
    await expect(savePortfolioPost(user, me(), link, forApplication)).rejects.toMatchObject({
      code: "portfolio_not_yours",
    });
    state.check = read("brand.az", ["nigar"]);
    await expect(savePortfolioPost(user, me(), link, forApplication)).resolves.toMatchObject({
      created: true,
    });
  });

  it("and a brand's post already in the portfolio doesn't get around that", async () => {
    const forApplication = { forApplication: true };
    await expect(savePortfolioPost(user, me("brand.az"), link, forApplication)).rejects.toMatchObject({
      code: "portfolio_not_yours",
    });
    // The stored owner is the creator's old username: the post itself says it is theirs.
    state.check = read("nigar");
    await expect(savePortfolioPost(user, me("nigar.old"), link, forApplication)).resolves.toMatchObject({
      created: false,
      item: { id: "old" },
    });
  });
});

describe("the brand of a video on its page", () => {
  it("joins the creator's brands with the video linked to it", async () => {
    await savePortfolioPost(user, me(), { ...link, folder_ids: ["f1"] });
    expect(state.added).toEqual([
      expect.objectContaining({
        creator_id: "c1",
        handle: "brand.az",
        name: "Brand AZ",
        avatar_url: "https://x/brand.jpg",
      }),
    ]);
    expect(state.filed).toEqual([{ folder_ids: ["f1"], brand_ids: ["b-new"] }]);
  });

  it("is not added twice", async () => {
    state.brands = new Map([["brand.az", "b1"]]);
    await savePortfolioPost(user, me(), link);
    expect(state.added).toEqual([]);
    expect(state.filed).toEqual([{ folder_ids: undefined, brand_ids: ["b1"] }]);
  });

  it("goes under its username when Instagram can't be asked (limit reached, outage)", async () => {
    state.account = new Error("rate_limited");
    await savePortfolioPost(user, me(), link);
    expect(state.added).toEqual([expect.objectContaining({ name: "brand.az", avatar_url: null })]);
  });

  it("never blocks the video", async () => {
    state.brandError = { code: "XX000", message: "down" };
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    await expect(savePortfolioPost(user, me(), link)).resolves.toMatchObject({ created: true });
    expect(state.filed).toEqual([{ folder_ids: undefined, brand_ids: [] }]);
  });

  it.each([
    ["the creator's own post", read("nigar")],
    ["a Collab post on the brand's page", read("brand.az", ["nigar"])],
  ])("%s adds no brand", async (_name, check) => {
    state.check = check;
    await savePortfolioPost(user, me(), link);
    expect(state.added).toEqual([]);
  });

  it("nor does a post refused for an application", async () => {
    await expect(savePortfolioPost(user, me(), link, { forApplication: true })).rejects.toThrow();
    expect(state.added).toEqual([]);
  });
});
