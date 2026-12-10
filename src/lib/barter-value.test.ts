import { describe, expect, it } from "vitest";
import { barterValue } from "./barter-value";

describe("barterValue", () => {
  it("reads amounts with a currency", () => {
    expect(barterValue("100 AZN dəyərində məhsul")).toBe(100);
    expect(barterValue("50 manatlıq hədiyyə sertifikatı")).toBe(50);
    expect(barterValue("₼ 30 dəyərində")).toBe(30);
    expect(barterValue("Qiyməti 45azn")).toBe(45);
    expect(barterValue("dəyəri 12,50 AZN")).toBe(12.5);
    expect(barterValue("1 200 AZN-lik paket")).toBe(1200);
  });
  it("ignores numbers without a currency", () => {
    expect(barterValue("2 nəfərlik səhər yeməyi, 1 litr çay, 20 dəqiqəlik video")).toBeNull();
    expect(barterValue("Avatr 12 üçün icmal")).toBeNull();
    expect(barterValue(null, "", undefined)).toBeNull();
  });
  it("takes the largest amount across texts", () => {
    expect(barterValue("çatdırılma 5 AZN", "məhsul 80 AZN")).toBe(80);
  });
});
