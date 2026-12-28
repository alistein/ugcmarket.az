import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PostStats } from "@/server/social/types";

vi.mock("server-only", () => ({}));

const state = vi.hoisted(() => ({
  post: null as unknown,
  item: { id: "i1", url: "https://www.instagram.com/p/DgIeBSXoR72/", network: "instagram", creator_id: "c1" },
  written: [] as Record<string, unknown>[],
}));

vi.mock("@/server/db/supabase", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const q = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () => ({
          data: table === "creator_socials" ? { handle: "Nigar.Creates" } : state.item,
          error: null,
        }),
        upsert: async (row: Record<string, unknown>) => {
          state.written.push(row);
          return { error: null };
        },
      };
      return q;
    },
  }),
}));
vi.mock("./social-cache", () => ({
  postKey: () => "k",
  profileKey: () => "k",
  readPost: async () => null,
  writePost: async () => "2026-12-22T10:00:00Z",
  readProfile: async () => null,
  writeProfile: async () => "2026-12-22T10:00:00Z",
}));
vi.mock("@/server/social/registry", () => ({
  providersFor: () => [],
  postProvidersFor: () => [{ id: "fake", fetchPost: async () => state.post }],
}));

import { checkPost, ownsPost, refreshPortfolioItemStats } from "./social-stats";

const post = (over: Partial<PostStats> = {}): PostStats => ({
  owner_handle: "brand.az",
  coauthors: ["nigar.creates"],
  media_type: "carousel",
  views: null,
  likes: 80,
  comments: 5,
  posted_at: null,
  thumbnail_source: null,
  ...over,
});

beforeEach(() => {
  state.written = [];
  state.post = post();
});

describe("Instagram Collab posts and photos", () => {
  it.each(["video", "image", "carousel"] as const)("a %s passes the check", async (media_type) => {
    state.post = post({ media_type });
    expect((await checkPost("instagram", state.item.url)).status).toBe("ok");
  });

  it("belongs to its owner and to every credited account, nobody else", () => {
    expect(ownsPost(post(), "brand.az")).toBe(true);
    expect(ownsPost(post(), "Nigar.Creates")).toBe(true);
    expect(ownsPost(post(), "someone")).toBe(false);
  });

  it("published by the brand with the creator credited: refreshed, and stored as the creator's", async () => {
    expect(await refreshPortfolioItemStats("i1")).toBe("updated");
    expect(state.written).toEqual([
      expect.objectContaining({ owner_handle: "nigar.creates", likes: 80, views: null }),
    ]);
    expect(state.written[0]).not.toHaveProperty("coauthors");
    expect(state.written[0]).not.toHaveProperty("media_type");
  });

  it("someone else's post keeps its real owner, so its numbers stay hidden", async () => {
    state.post = post({ coauthors: [] });
    await refreshPortfolioItemStats("i1");
    expect(state.written[0]).toMatchObject({ owner_handle: "brand.az" });
  });
});
