import { describe, expect, it } from "vitest";
import { buildPortfolio, type PortfolioRows } from "./portfolio-build";

const stats = (owner_handle: string | null, views: number | null, fetched_at = "2026-12-26T09:00:00Z") => ({
  owner_handle,
  views,
  likes: 10,
  comments: 1,
  posted_at: "2026-11-01T00:00:00Z",
  fetched_at,
  thumbnail_url: "https://x.supabase.co/cover.jpg",
  caption: "Səhər qəhvəsi #kofe",
  duration_seconds: 21,
});
const item = (id: string, st: ReturnType<typeof stats> | null, title: string | null = null) => ({
  id,
  url: `https://www.instagram.com/reel/${id}/`,
  network: "instagram" as const,
  title,
  created_at: "2026-12-01T00:00:00Z",
  portfolio_item_stats: st,
});
const rows = (
  over: Partial<PortfolioRows> = {},
  items = [item("own", stats("aysel.mmd", 100))],
): PortfolioRows => ({
  creator: {
    id: "c",
    handle: "aysel",
    display_name: "Aysel",
    avatar_url: null,
    city: "baku",
    bio: null,
    categories: ["beauty"],
    shoot_options: ["at_home"],
    paid_open: true,
    barter_open: true,
    repost_open: false,
    review_status: "approved",
    creator_socials: [{ network: "instagram", handle: "Aysel.mmd", followers: 0 }],
    creator_social_stats: [
      { network: "instagram", handle: "aysel.mmd", followers: 18_300, fetched_at: "2026-12-26T09:00:00Z" },
    ],
    portfolio_items: items,
  },
  folders: [],
  brands: [],
  collabs: [],
  ...over,
});
const brand = (over = {}) => ({
  id: "b1",
  handle: "kenvue",
  name: "Kenvue",
  avatar_url: null,
  brand_id: null as string | null,
  portfolio_brand_items: [] as { portfolio_item_id: string }[],
  ...over,
});

describe("whose numbers count", () => {
  it("shows the creator's own, whatever the letter case of the username", () => {
    const [v] = buildPortfolio(rows()).videos;
    expect(v).toMatchObject({ views: 100, foreign: false, title: "Səhər qəhvəsi", own_title: null });
  });
  it("hides a stranger's viral Reel and leaves it out of the totals", () => {
    const p = buildPortfolio(
      rows({}, [item("own", stats("aysel.mmd", 100)), item("x", stats("mrbeast", 9e6))]),
    );
    expect(p.videos[1]).toMatchObject({ views: null, likes: null, foreign: true });
    expect(p.stats).toMatchObject({ total: 100, video_count: 2, measured: 1 });
  });
  it("shows the views of a video on a brand's page and leaves them out of the totals", () => {
    const items = [
      item("own", stats("aysel.mmd", 100)),
      item("x", stats("kenvue", 5000, "2026-12-28T09:00:00Z")),
    ];
    const p = buildPortfolio(rows({ brands: [brand()] }, items));
    expect(p.videos[1]).toMatchObject({ views: 5000, foreign: false, brand_page: true });
    expect(p.stats).toMatchObject({ total: 100, best: 100, measured: 1, on_brand_pages: 1 });
    // As old as the numbers that are counted.
    expect(p.stats.refreshed_at).toBe("2026-12-26T09:00:00Z");
    expect(p.folders[0]).toMatchObject({ kind: "all", video_count: 2, total_views: 100 });
  });
  it("counts a UGCMarket collaboration whatever account it is on", () => {
    const collabs = [{ portfolio_item_id: "x", brand: { id: "u1", name: "Kenvue AZ", logo_url: null } }];
    const p = buildPortfolio(rows({ brands: [brand()], collabs }, [item("x", stats("kenvue", 5000))]));
    expect(p.videos[0]).toMatchObject({ brand_page: false });
    expect(p.stats.total).toBe(5000);
  });
  it("does not call a video foreign before it was checked", () => {
    expect(buildPortfolio(rows({}, [item("new", null)])).videos[0]).toMatchObject({
      foreign: false,
      views: null,
    });
  });
});

const collab = {
  portfolio_item_id: "own",
  brand: { id: "u1", name: "Kenvue AZ", logo_url: "https://logo" },
};

describe("brands", () => {
  it("adds the brand of an accepted UGCMarket collaboration by itself", () => {
    const p = buildPortfolio(rows({ collabs: [collab] }));
    expect(p.brands).toEqual([
      expect.objectContaining({
        id: "u1",
        name: "Kenvue AZ",
        via_ugcmarket: true,
        editable: false,
        video_count: 1,
      }),
    ]);
    expect(p.videos[0]).toMatchObject({ via_ugcmarket: true, brand_ids: ["u1"] });
  });
  it("lists a brand once when the creator added it too", () => {
    const p = buildPortfolio(rows({ collabs: [collab], brands: [brand({ brand_id: "u1" })] }));
    expect(p.brands).toHaveLength(1);
    expect(p.brands[0]).toMatchObject({
      id: "b1",
      name: "Kenvue",
      via_ugcmarket: true,
      avatar_url: "https://logo",
      video_count: 1,
    });
  });
  it("counts a video once per brand even when it is linked by hand as well", () => {
    const own = brand({ brand_id: "u1", portfolio_brand_items: [{ portfolio_item_id: "own" }] });
    expect(buildPortfolio(rows({ collabs: [collab], brands: [own] })).brands[0].video_count).toBe(1);
  });
  it("forgets a collaboration whose video left the portfolio", () => {
    expect(buildPortfolio(rows({ collabs: [{ ...collab, portfolio_item_id: "gone" }] })).brands).toEqual([]);
  });
});

describe("folders and followers", () => {
  it("keeps the creator's order and works before the migration", () => {
    const folder = (id: string, position: number, ids: string[]) => ({
      id,
      kind: null,
      name: id,
      slug: id,
      description: null,
      position,
      portfolio_folder_items: ids.map((portfolio_item_id, i) => ({
        portfolio_item_id,
        position: ids.length - i,
      })),
    });
    const items = [item("a", stats("aysel.mmd", 1)), item("b", stats("aysel.mmd", 2))];
    const p = buildPortfolio(
      rows({ folders: [folder("second", 1, []), folder("first", 0, ["a", "b"])] }, items),
    );
    expect(p.folders.map((f) => f.id)).toEqual(["all", "collabs", "first", "second"]);
    expect(p.folders[2]).toMatchObject({ item_ids: ["b", "a"], total_views: 3 });
    expect(p.folders[3]).toMatchObject({ video_count: 0, total_views: null });
    expect(buildPortfolio(rows({ folders: null, brands: null }))).toMatchObject({
      editable: false,
      folders: [],
    });
  });
  it("starts with every video, whatever folders the creator has", () => {
    const items = [item("a", stats("aysel.mmd", 1)), item("b", stats("aysel.mmd", 2))];
    const [all, ...rest] = buildPortfolio(rows({ folders: [] }, items)).folders;
    expect(all).toMatchObject({ kind: "all", slug: "butun-videolar", video_count: 2, total_views: 3 });
    expect([...all.item_ids].sort()).toEqual(["a", "b"]);
    // "Əməkdaşlıqlar" is there from the start, empty.
    expect(rest).toMatchObject([{ kind: "collabs", video_count: 0, item_ids: [] }]);
  });
  it("collects a brand's videos and UGCMarket collaborations before the creator's own folders", () => {
    const linked = brand({ brand_id: null, portfolio_brand_items: [{ portfolio_item_id: "a" }] });
    const items = ["a", "b", "c"].map((id) => item(id, stats("aysel.mmd", 1)));
    const via = { ...collab, portfolio_item_id: "b" };
    const own = { id: "f", kind: null, name: "f", slug: "f", description: null, position: 0 };
    const p = buildPortfolio(
      rows({ brands: [linked], collabs: [via], folders: [{ ...own, portfolio_folder_items: [] }] }, items),
    );
    expect(p.folders.map((f) => f.kind)).toEqual(["all", "collabs", null]);
    expect([...p.folders[1].item_ids].sort()).toEqual(["a", "b"]);
  });
  it("uses the checked follower count, and null instead of the default 0", () => {
    expect(buildPortfolio(rows()).creator.instagram).toEqual({ handle: "Aysel.mmd", followers: 18_300 });
    const r = rows();
    r.creator.creator_social_stats = null;
    expect(buildPortfolio(r).creator.instagram?.followers).toBeNull();
  });
});
