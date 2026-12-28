import { describe, expect, it } from "vitest";
import { isPostDue, isStale, RETRY_MS, STALE_MS } from "./due";

const now = Date.parse("2026-12-18T03:17:00Z");
const ago = (ms: number) => new Date(now - ms).toISOString();
const HOUR = 60 * 60 * 1000;

describe("isStale", () => {
  it("is due when never checked", () => {
    expect(isStale(null, null, now)).toBe(true);
  });
  it("waits a month after a success and a day after an attempt", () => {
    expect(isStale(ago(STALE_MS - HOUR), ago(STALE_MS - HOUR), now)).toBe(false);
    expect(isStale(ago(STALE_MS + HOUR), ago(STALE_MS + HOUR), now)).toBe(true);
    expect(isStale(null, ago(RETRY_MS - HOUR), now)).toBe(false);
    expect(isStale(null, ago(RETRY_MS + HOUR), now)).toBe(true);
  });
});

describe("isPostDue", () => {
  const thumb = "https://x.supabase.co/storage/v1/object/public/portfolio-thumbs/a.jpg";
  it("is due when the post has no stats row at all", () => {
    expect(isPostDue(undefined, now)).toBe(true);
  });
  it("leaves a fresh post with a cover alone for a month", () => {
    expect(
      isPostDue(
        { fetched_at: ago(20 * 24 * HOUR), attempted_at: ago(20 * 24 * HOUR), thumbnail_url: thumb },
        now,
      ),
    ).toBe(false);
  });
  it("retries a missing cover the next day instead of next month", () => {
    const st = { fetched_at: ago(2 * 24 * HOUR), attempted_at: ago(2 * 24 * HOUR), thumbnail_url: null };
    expect(isPostDue(st, now)).toBe(true);
    expect(isPostDue({ ...st, attempted_at: ago(HOUR) }, now)).toBe(false);
  });
  it("keeps the daily retry for posts that never got numbers", () => {
    expect(
      isPostDue({ fetched_at: null, attempted_at: ago(RETRY_MS + HOUR), thumbnail_url: null }, now),
    ).toBe(true);
    expect(isPostDue({ fetched_at: null, attempted_at: ago(HOUR), thumbnail_url: null }, now)).toBe(false);
  });
});
