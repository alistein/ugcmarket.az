import { describe, expect, it } from "vitest";
import { average, cleanPostCounts, cleanProfileCounts, count } from "./counts";

describe("count", () => {
  it("keeps real counts and drops Instagram's -1 for hidden likes", () => {
    expect(count(0)).toBe(0);
    expect(count(929)).toBe(929);
    expect(count(-1)).toBeNull();
    expect(count(null)).toBeNull();
    expect(count(undefined)).toBeNull();
    expect(count(Number.NaN)).toBeNull();
    expect(count("12")).toBeNull();
  });
});

describe("average", () => {
  it("skips hidden (-1) and missing values instead of averaging them in", () => {
    expect(average([-1, -1, -1])).toBeNull();
    expect(average([-1, 100, 300, null])).toBe(200);
    expect(average([])).toBeNull();
  });
});

describe("cleanProfileCounts", () => {
  // The cached Apify result for an account that hides likes (instagram:jaleagalar, 2026-12-18):
  // avg_likes -1 broke the creator_social_stats write (check avg_likes >= 0) every day.
  it("turns hidden likes into null and keeps everything else", () => {
    const p = cleanProfileCounts({
      followers: 43764,
      posts: 789,
      avg_views: null,
      avg_likes: -1,
      recent: [{ url: "u", views: null, likes: -1, comments: 3, posted_at: null }],
      bio: "Baku",
    });
    expect(p).toEqual({
      followers: 43764,
      posts: 789,
      avg_views: null,
      avg_likes: null,
      recent: [{ url: "u", views: null, likes: null, comments: 3, posted_at: null }],
      bio: "Baku",
    });
  });

  it("copes with cache rows that have no recent list", () => {
    expect(
      cleanProfileCounts({ followers: 1, posts: null, avg_views: null, avg_likes: null }).recent,
    ).toEqual([]);
  });
});

describe("cleanPostCounts", () => {
  // instagram:De4sQxSuQgq: views 67099, likes -1 → the portfolio_item_stats row was rejected.
  it("keeps the views of a Reel whose likes are hidden", () => {
    expect(cleanPostCounts({ views: 67099, likes: -1, comments: 50, owner_handle: "x" })).toEqual({
      views: 67099,
      likes: null,
      comments: 50,
      owner_handle: "x",
    });
  });
});
