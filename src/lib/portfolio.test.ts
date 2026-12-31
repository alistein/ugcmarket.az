import { describe, expect, it } from "vitest";
import type { PortfolioVideo } from "@/schemas";
import {
  brandName,
  captionTitle,
  daysSince,
  formatCount,
  myPagePath,
  portfolioRoute,
  portfolioStats,
  sortVideos,
} from "./portfolio";
import { autoFolders } from "./portfolio-folders";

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

describe("myPagePath", () => {
  it("is the creator's own /@handle, and /me until the handle is known", () => {
    expect(myPagePath("aysel.mmd")).toBe("/@aysel.mmd");
    expect(myPagePath(null)).toBe("/me");
    expect(myPagePath(undefined)).toBe("/me");
  });
});
