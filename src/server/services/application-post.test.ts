import { describe, expect, it } from "vitest";
import { type PostRow, toApplicationPost } from "./application-post";

const row = (over: Partial<PostRow> = {}): PostRow => ({
  id: "p1",
  application_id: "a1",
  url: "https://www.instagram.com/reel/DgBQriHgRoa/",
  created_at: "2026-12-19T10:00:00Z",
  views: null,
  likes: null,
  comments: null,
  posted_at: null,
  thumbnail_url: null,
  stats_at: null,
  portfolio_item_id: "i1",
  seen_by_brand_at: null,
  ...over,
});
const stats = {
  views: 1200,
  likes: 80,
  comments: 5,
  posted_at: "2026-12-18T09:00:00Z",
  thumbnail_url: "https://x/t.jpg",
  fetched_at: "2026-12-19T09:00:00Z",
};

describe("application post", () => {
  it("in the portfolio: the live stats win", () => {
    const p = toApplicationPost(row({ views: 3, seen_by_brand_at: "2026-12-19T11:00:00Z" }), {
      exists: true,
      stats,
    });
    expect(p).toEqual({
      id: "p1",
      url: "https://www.instagram.com/reel/DgBQriHgRoa/",
      created_at: "2026-12-19T10:00:00Z",
      thumbnail_url: "https://x/t.jpg",
      views: 1200,
      likes: 80,
      comments: 5,
      posted_at: "2026-12-18T09:00:00Z",
      stats_at: "2026-12-19T09:00:00Z",
      in_portfolio: true,
      seen_by_brand_at: "2026-12-19T11:00:00Z",
    });
  });

  it("in the portfolio, not read yet: no numbers", () => {
    const p = toApplicationPost(row(), { exists: true, stats: null });
    expect(p).toMatchObject({ views: null, likes: null, stats_at: null, in_portfolio: true });
  });

  it("removed from the portfolio: the snapshot stands", () => {
    const p = toApplicationPost(
      row({
        portfolio_item_id: null,
        views: 900,
        likes: 40,
        comments: 2,
        thumbnail_url: "https://x/s.jpg",
        stats_at: "2026-12-17T00:00:00Z",
      }),
      { exists: false, stats: null },
    );
    expect(p).toMatchObject({
      views: 900,
      likes: 40,
      comments: 2,
      thumbnail_url: "https://x/s.jpg",
      stats_at: "2026-12-17T00:00:00Z",
      in_portfolio: false,
    });
  });

  it("before the migration: a link-only post shows no numbers, an old self-reported one keeps them", () => {
    const legacy = { id: "p1", application_id: "a1", url: "u", created_at: "c", likes: null, comments: null };
    expect(
      toApplicationPost(
        { ...legacy, views: 0, posted_at: null, self_reported: false },
        { exists: false, stats: null },
      ),
    ).toMatchObject({ views: null, in_portfolio: false, seen_by_brand_at: null, thumbnail_url: null });
    expect(
      toApplicationPost(
        { ...legacy, views: 50, posted_at: "2026-11-01", self_reported: true },
        { exists: false, stats: null },
      ),
    ).toMatchObject({ views: 50, posted_at: "2026-11-01" });
  });
});
