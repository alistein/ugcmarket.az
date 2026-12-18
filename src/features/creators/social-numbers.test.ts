import { describe, expect, it } from "vitest";
import { socialNumbers } from "./hooks";

const social = {
  network: "instagram" as const,
  handle: "jaleagalar",
  followers: 0,
  avg_views: null,
  verified: false,
};

describe("socialNumbers", () => {
  it("shows unknown, not 0, when sign-up stored the default 0 and nothing is checked yet", () => {
    expect(socialNumbers({ creator_social_stats: [] }, social).followers).toBeNull();
  });

  it("prefers the checked number for the same handle", () => {
    const n = socialNumbers(
      {
        creator_social_stats: [
          {
            network: "instagram",
            handle: "JaleAgalar",
            followers: 43764,
            posts: 789,
            avg_views: null,
            avg_likes: null,
            source: "instagram_apify",
            fetched_at: "2026-12-18T03:34:28Z",
          },
        ],
      },
      social,
    );
    expect(n).toMatchObject({ followers: 43764, checked: true });
  });

  it("keeps a real self-reported number", () => {
    expect(socialNumbers({ creator_social_stats: [] }, { ...social, followers: 16749 }).followers).toBe(
      16749,
    );
  });
});
