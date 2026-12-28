import { describe, expect, it } from "vitest";
import { countNew, isNewer, newestAccepted } from "./accepted-seen";

describe("new acceptances", () => {
  it("takes the latest acceptance and ignores declines", () => {
    expect(
      newestAccepted([
        { result: "accepted", result_at: "2026-12-20T10:00:00Z" },
        { result: "declined", result_at: "2026-12-23T10:00:00Z" },
        { result: "accepted", result_at: "2026-12-22T10:00:00+04:00" },
        { result: null, result_at: null },
      ]),
    ).toBe("2026-12-22T10:00:00+04:00");
    expect(newestAccepted([{ result: "declined", result_at: "2026-12-23T10:00:00Z" }])).toBeNull();
  });
  it("counts only acceptances after the last seen one", () => {
    const list = [
      { result: "accepted" as const, result_at: "2026-12-20T10:00:00Z" },
      { result: "accepted" as const, result_at: "2026-12-22T10:00:00Z" },
      { result: "declined" as const, result_at: "2026-12-23T10:00:00Z" },
    ];
    expect(countNew(list, null)).toBe(2);
    expect(countNew(list, "2026-12-20T10:00:00Z")).toBe(1);
    expect(countNew(list, "2026-12-22T10:00:00Z")).toBe(0);
  });
  it("is new until seen, and again when a later one comes", () => {
    expect(isNewer("2026-12-20T10:00:00Z", null)).toBe(true);
    expect(isNewer("2026-12-20T10:00:00Z", "2026-12-20T10:00:00Z")).toBe(false);
    expect(isNewer("2026-12-21T10:00:00Z", "2026-12-20T10:00:00Z")).toBe(true);
    expect(isNewer(null, null)).toBe(false);
  });
});
