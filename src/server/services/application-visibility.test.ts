import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/supabase", () => ({ createUserClient: vi.fn(), createAdminClient: vi.fn() }));
vi.mock("./application-results", () => ({ declineUnchosen: vi.fn() }));
vi.mock("./brands", () => ({ getMyBrand: vi.fn(), findMembership: vi.fn(), getPublicBrand: vi.fn() }));

import { hiddenReason, isOver } from "./application-visibility";

const TODAY = "2026-12-30";
const live = { status: "published", deadline: "2026-12-30" };
const ended = { status: "published", deadline: "2026-12-29" };
const closed = { status: "closed", deadline: "2027-02-01" };

describe("when a listing is over", () => {
  it("the deadline day itself still counts, the next morning does not", () => {
    expect(isOver(live, TODAY)).toBe(false);
    expect(isOver(ended, TODAY)).toBe(true);
    expect(isOver({ ...ended, status: "paused" }, TODAY)).toBe(true);
    expect(isOver(closed, TODAY)).toBe(true);
    expect(isOver({ status: "published", deadline: null }, TODAY)).toBe(false);
    expect(isOver({ ...ended, status: "draft" }, TODAY)).toBe(false);
  });
});

describe("what the brand still sees", () => {
  const why = (a: Parameters<typeof hiddenReason>[0], c = ended) => hiddenReason(a, c, TODAY);

  it("everyone while the listing is open, also the declined", () => {
    for (const brand_status of ["new", "shortlisted", "accepted", "declined"])
      expect(why({ brand_status }, live)).toBeNull();
  });

  it("the accepted ones after it, also when the creator was not told yet", () => {
    for (const c of [ended, closed]) {
      expect(why({ brand_status: "accepted", result: "accepted" }, c)).toBeNull();
      expect(why({ brand_status: "accepted", result: null }, c)).toBeNull();
    }
  });

  it("the others with their reason", () => {
    expect(why({ brand_status: "shortlisted" })).toBe("expired");
    expect(why({ brand_status: "new" }, closed)).toBe("closed");
    expect(why({ brand_status: "declined" })).toBe("declined");
    expect(why({ brand_status: "declined", result: "declined", result_reason: "price" })).toBe("declined");
    expect(why({ brand_status: "declined", result: "declined", result_reason: "filled" }, closed)).toBe(
      "closed",
    );
    // The daily job closed it and declined them: still "time ran out", not "closed".
    expect(why({ brand_status: "declined", result: "declined", result_reason: "expired" }, closed)).toBe(
      "expired",
    );
  });
});
