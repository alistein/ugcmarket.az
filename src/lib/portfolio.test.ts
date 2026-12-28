import { describe, expect, it } from "vitest";
import type { Portfolio, PortfolioVideo } from "@/schemas";
import {
  ALL_VIDEOS_SLUG,
  autoFolders,
  COLLABS_SLUG,
  isAutoFolder,
  brandName,
  captionTitle,
  daysSince,
  folderPage,
  formatCount,
  myPagePath,
  portfolioRoute,
  portfolioStats,
  publicPortfolio,
  sortVideos,
} from "./portfolio";

const video = (id: string, v: Partial<PortfolioVideo> = {}): PortfolioVideo => ({
  id,
  url: `https://www.instagram.com/reel/${id}/`,
  network: "instagram",
  title: null,
  own_title: null,
  caption: null,
  cover_url: null,
  views: null,
  likes: null,
  comments: null,
  duration_seconds: null,
  posted_at: null,
  added_at: "2026-12-01T00:00:00Z",
  foreign: false,
  brand_page: false,
  via_ugcmarket: false,
  brand_ids: [],
  ...v,
});

describe("formatCount", () => {
  it("writes numbers the Azerbaijani way", () => {
    expect(formatCount(1_800_000, "az")).toBe("1,8M");
    expect(formatCount(46_000, "az")).toBe("46K");
    expect(formatCount(18_300, "az")).toBe("18,3K");
    expect(formatCount(312_400, "az")).toBe("312K");
    expect(formatCount(950, "az")).toBe("950");
    expect(formatCount(0, "az")).toBe("0");
    expect(formatCount(18_300, "en")).toBe("18.3K");
  });
  it("moves to the next unit instead of 1000K", () => {
    expect(formatCount(999_499, "az")).toBe("999K");
    expect(formatCount(999_960, "az")).toBe("1M");
    expect(formatCount(99_960, "az")).toBe("100K");
    expect(formatCount(2_400_000_000, "az")).toBe("2,4B");
  });
});

describe("captionTitle", () => {
  it("takes the first line with words, without hashtags and mentions", () => {
    expect(captionTitle("✨✨\n\nGecə dəri baxımı rutini #skincare @kenvue\nİkinci sətir")).toBe(
      "Gecə dəri baxımı rutini",
    );
    expect(captionTitle("#ugc #baku")).toBeNull();
    expect(captionTitle("")).toBeNull();
    expect(captionTitle(null)).toBeNull();
  });
  it("cuts a long line at a word", () => {
    const t = captionTitle(
      "Bu gün sizə evdə hazırladığım çox dadlı şəkərbura reseptini addım addım göstərirəm baxın",
    )!;
    expect(t.length).toBeLessThanOrEqual(81);
    expect(t.endsWith("…")).toBe(true);
    expect(t).not.toMatch(/\s…$/);
  });
});

describe("brandName", () => {
  it("drops the tagline and emoji Instagram names carry", () => {
    expect(brandName("Kenvue Azərbaycan | Rəsmi səhifə ✨", "kenvue.az")).toBe("Kenvue Azərbaycan");
    expect(brandName("NIKE", "nike")).toBe("NIKE");
    expect(brandName("Coca-Cola", "cocacola")).toBe("Coca-Cola");
    expect(brandName("🇦🇿🔥", "berg.drinks")).toBe("berg.drinks");
    expect(brandName(null, "189taksi")).toBe("189taksi");
  });
});

describe("portfolioStats", () => {
  it("counts only what Instagram told, and says for how many videos", () => {
    const s = portfolioStats([video("a", { views: 300 }), video("b", { views: 100 }), video("c")]);
    expect(s).toMatchObject({
      metric: "views",
      total: 400,
      average: 200,
      best: 300,
      video_count: 3,
      measured: 2,
    });
  });
  it("falls back to likes when no video has views", () => {
    expect(portfolioStats([video("a", { likes: 10 }), video("b", { likes: 30 })])).toMatchObject({
      metric: "likes",
      total: 40,
      average: 20,
      best: 30,
    });
  });
  it("leaves out someone else's post and never makes up a zero", () => {
    expect(portfolioStats([video("a", { views: 9_000_000, foreign: true })])).toMatchObject({
      total: null,
      average: null,
      best: null,
      measured: 0,
      video_count: 1,
    });
    expect(portfolioStats([])).toMatchObject({ metric: "views", total: null, video_count: 0 });
  });
});

describe("videos on brands' pages", () => {
  const list = [video("own", { views: 100 }), video("brand", { views: 9_000_000, brand_page: true })];
  it("keep their views and stay out of every total", () => {
    expect(portfolioStats(list)).toEqual({
      metric: "views",
      total: 100,
      average: 100,
      best: 100,
      video_count: 2,
      measured: 1,
      on_brand_pages: 1,
    });
    expect(autoFolders(list)[0]).toMatchObject({ video_count: 2, total_views: 100 });
    expect(portfolioStats(list.slice(1))).toMatchObject({ total: null, best: null, measured: 0 });
  });
});

describe("sortVideos", () => {
  const list = [
    video("old", { views: 5, posted_at: "2026-01-01T00:00:00Z" }),
    video("unknown", { likes: 900, posted_at: "2026-12-20T00:00:00Z" }),
    video("best", { views: 50, posted_at: "2026-06-01T00:00:00Z" }),
  ];
  it("puts the most viewed first and unknown views last", () => {
    expect(sortVideos(list).map((v) => v.id)).toEqual(["best", "old", "unknown"]);
  });
  it("sorts by date for newest", () => {
    expect(sortVideos(list, "new").map((v) => v.id)).toEqual(["unknown", "best", "old"]);
  });
});

describe("daysSince", () => {
  it("goes by the calendar day, not by 24 hours", () => {
    const now = new Date(2026, 11, 27, 0, 30);
    expect(daysSince(new Date(2026, 11, 27, 0, 5).toISOString(), now)).toBe(0);
    expect(daysSince(new Date(2026, 11, 26, 23, 50).toISOString(), now)).toBe(1);
    expect(daysSince(new Date(2026, 11, 28).toISOString(), now)).toBe(0);
  });
});

describe("portfolioRoute", () => {
  it("serves the shared links from the creator pages", () => {
    expect(portfolioRoute("/az/@aysel")).toBe("/az/creator/aysel");
    expect(portfolioRoute("/ru/@aysel.mmd/gozellik")).toBe("/ru/creator/aysel.mmd/gozellik");
    expect(portfolioRoute("/az/%40aysel/")).toBe("/az/creator/aysel");
  });
  it("leaves everything else alone", () => {
    for (const p of ["/@aysel", "/az", "/az/@", "/az/campaigns/@x", "/az/@a/b/c", "/az/creator/aysel"])
      expect(portfolioRoute(p)).toBeNull();
  });
});

const portfolio: Portfolio = {
  creator: {
    id: "c",
    handle: "aysel",
    display_name: "Aysel",
    avatar_url: null,
    city: "baku",
    bio: null,
    categories: [],
    shoot_options: [],
    paid_open: true,
    barter_open: false,
    repost_open: false,
    review_status: "approved",
    instagram: null,
  },
  videos: [
    video("a", { views: 100, brand_ids: ["b1"] }),
    video("b", { views: 300, brand_ids: ["b1", "b2"] }),
    video("c", { views: 1000 }),
  ],
  stats: {
    metric: "views",
    total: 1400,
    average: 467,
    best: 1000,
    video_count: 3,
    measured: 3,
    on_brand_pages: 0,
    refreshed_at: null,
  },
  brands: [
    {
      id: "b1",
      name: "A",
      avatar_url: null,
      handle: "a",
      via_ugcmarket: false,
      editable: true,
      video_count: 2,
    },
    {
      id: "b2",
      name: "B",
      avatar_url: null,
      handle: null,
      via_ugcmarket: true,
      editable: false,
      video_count: 1,
    },
    {
      id: "b3",
      name: "C",
      avatar_url: null,
      handle: "c",
      via_ugcmarket: false,
      editable: true,
      video_count: 0,
    },
  ],
  folders: [
    {
      id: "f1",
      kind: "best",
      name: "Ən yaxşı işlər",
      slug: "en-yaxsi-isler",
      description: null,
      item_ids: ["b", "a"],
      video_count: 2,
      total_views: 400,
    },
    {
      id: "f2",
      kind: "personal",
      name: "Şəxsi",
      slug: "shexsi",
      description: null,
      item_ids: [],
      video_count: 0,
      total_views: null,
    },
  ],
  editable: true,
};

describe("publicPortfolio", () => {
  it("hides empty folders and brands without a video", () => {
    const p = publicPortfolio(portfolio);
    expect(p.folders.map((f) => f.id)).toEqual(["f1"]);
    expect(p.brands.map((b) => b.id)).toEqual(["b1", "b2"]);
    expect(p.editable).toBe(false);
  });
});

describe("folderPage", () => {
  it("counts only the folder's own videos, in the creator's order", () => {
    const page = folderPage(portfolio, "en-yaxsi-isler")!;
    expect(page.videos.map((v) => v.id)).toEqual(["b", "a"]);
    expect(page.stats).toMatchObject({ total: 400, average: 200, best: 300, video_count: 2 });
    expect(page.totals).toMatchObject({ total: 1400 });
  });
  it("is null for a folder that isn't there", () => expect(folderPage(portfolio, "x")).toBeNull());
});

describe("autoFolders", () => {
  const videos = ["a", "b", "c"].map((id, i) => ({
    ...portfolio.videos[0],
    id,
    views: 10 * (i + 1),
    foreign: false,
    posted_at: `2026-06-0${i + 1}T00:00:00Z`,
    brand_ids: id === "b" ? [] : ["b1"],
  }));
  it("starts with every video, newest first", () => {
    const [all] = autoFolders(videos);
    expect(all).toMatchObject({ kind: "all", slug: ALL_VIDEOS_SLUG, video_count: 3, total_views: 60 });
    expect(all.item_ids).toEqual(["c", "b", "a"]);
  });
  it("collects the videos made for brands, from the first one on", () => {
    const [, collabs] = autoFolders(videos);
    expect(collabs).toMatchObject({ kind: "collabs", slug: COLLABS_SLUG, video_count: 2, total_views: 40 });
    expect(collabs.item_ids).toEqual(["c", "a"]);
    expect(autoFolders([videos[1]]).map((f) => f.kind)).toEqual(["all"]);
  });
  it("counts a video made for two brands once", () => {
    const two = [{ ...videos[0], brand_ids: ["b1", "b2"] }];
    expect(autoFolders(two)[1].item_ids).toEqual(["a"]);
  });
  it("are ours, unlike the creator's folders", () => {
    expect(autoFolders(videos).every(isAutoFolder)).toBe(true);
    expect(portfolio.folders.some(isAutoFolder)).toBe(false);
  });
  it("is hidden from brands while there is no video", () => {
    const p = { ...portfolio, videos: [], folders: autoFolders([]) };
    expect(p.folders).toHaveLength(1);
    expect(publicPortfolio(p).folders).toEqual([]);
  });
});

describe("myPagePath", () => {
  it("is the creator's own /@handle, and /me until the handle is known", () => {
    expect(myPagePath("aysel.mmd")).toBe("/@aysel.mmd");
    expect(myPagePath(null)).toBe("/me");
    expect(myPagePath(undefined)).toBe("/me");
  });
});
