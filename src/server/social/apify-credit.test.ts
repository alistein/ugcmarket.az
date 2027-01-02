import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/supabase", () => ({ createAdminClient: () => ({}) }));

import { creditAlert, isApifyCreditError, LOW_USD, readCredit } from "./apify-credit";

const credit = (remaining_usd: number) => ({ remaining_usd, resets_at: null });

describe("isApifyCreditError", () => {
  it("knows the refusals we have seen", () => {
    expect(isApifyCreditError('HTTP 403: { "message": "Monthly usage hard limit exceeded" }')).toBe(true);
    expect(isApifyCreditError('HTTP 402: { "type": "not-enough-usage-to-run-paid-actor" }')).toBe(true);
  });
  it("knows the monthly limit whatever the sentence says", () => {
    const free =
      'HTTP 403: { "error": { "type": "platform-feature-disabled", "message": "You\'ve used the $5 of monthly usage included in the Free plan." } }';
    expect(isApifyCreditError(free)).toBe(true);
  });
  it("leaves other failures alone", () => {
    expect(isApifyCreditError("HTTP 502: Bad Gateway")).toBe(false);
    expect(isApifyCreditError("HTTP 403: insufficient permissions")).toBe(false);
    expect(isApifyCreditError("network: timeout")).toBe(false);
  });
});

describe("readCredit", () => {
  it("is the limit minus this month's usage, never below zero", () => {
    const json = (used: number) => ({
      data: {
        monthlyUsageCycle: { endAt: "2027-01-20T23:59:59.999Z" },
        limits: { maxMonthlyUsageUsd: 10 },
        current: { monthlyUsageUsd: used },
      },
    });
    expect(readCredit(json(5.809))).toEqual({ remaining_usd: 4.19, resets_at: "2027-01-20T23:59:59.999Z" });
    expect(readCredit(json(10.02))?.remaining_usd).toBe(0);
  });
  it("is unknown when Apify's answer changes shape", () => {
    expect(readCredit({})).toBeNull();
  });
});

describe("creditAlert", () => {
  it("warns below the threshold and says when the credit is gone", () => {
    expect(creditAlert(credit(LOW_USD), false)).toBeNull();
    expect(creditAlert(credit(LOW_USD - 0.01), false)).toBe("apify.low");
    expect(creditAlert(credit(0), false)).toBe("apify.out");
  });
  it("trusts a refusal over the numbers, and stays quiet when nothing is known", () => {
    expect(creditAlert(credit(4), true)).toBe("apify.out");
    expect(creditAlert(null, true)).toBe("apify.out");
    expect(creditAlert(null, false)).toBeNull();
  });
});
