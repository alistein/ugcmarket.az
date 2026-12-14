import { describe, expect, it } from "vitest";
import { buildProgress, type ProgressInput, type ProgressSignal } from "./application-progress";

const app = (over: Partial<ProgressInput> = {}): ProgressInput => ({
  created_at: "2026-12-10T10:00:00Z",
  result: null,
  result_at: null,
  brand_id: "b1",
  brand_approved: true,
  listing_open: true,
  seen_at: null,
  ...over,
});
const sig = (kind: ProgressSignal["kind"], at: string, brand = "b1"): ProgressSignal => ({
  brand_id: brand,
  kind,
  created_at: at,
});

describe("application progress", () => {
  it("is sent until the brand does something", () => {
    expect(buildProgress(app(), [])).toEqual({
      stage: "sent",
      latest: "sent",
      latest_at: "2026-12-10T10:00:00Z",
      events: ["sent"],
      at: { sent: "2026-12-10T10:00:00Z" },
      times: {},
      listing_open: true,
    });
  });

  it("is seen once the application was opened", () => {
    const p = buildProgress(app({ seen_at: "2026-12-11T08:00:00Z" }), []);
    expect(p).toMatchObject({ stage: "seen", latest: "seen", latest_at: "2026-12-11T08:00:00Z" });
  });

  it("counts a profile view as seen, and names it when it is the latest", () => {
    const p = buildProgress(app({ seen_at: "2026-12-11T08:00:00Z" }), [
      sig("profile_viewed", "2026-12-11T09:00:00Z"),
    ]);
    expect(p).toMatchObject({ stage: "seen", latest: "profile_viewed" });
  });

  it("reaches contact when contacts or Instagram were opened, even without a seen mark", () => {
    const p = buildProgress(app(), [sig("instagram_clicked", "2026-12-12T09:00:00Z")]);
    expect(p).toMatchObject({ stage: "contact", latest: "instagram_clicked" });
  });

  it("stays at contact when a profile view comes later", () => {
    const p = buildProgress(app(), [
      sig("contacts_opened", "2026-12-12T09:00:00Z"),
      sig("profile_viewed", "2026-12-13T09:00:00Z"),
    ]);
    expect(p).toMatchObject({ stage: "contact", latest: "profile_viewed" });
    expect(p.events).toEqual(["sent", "contacts_opened", "profile_viewed"]);
  });

  it("ignores signals from before the application and from other brands", () => {
    const p = buildProgress(app(), [
      sig("contacts_opened", "2026-12-09T09:00:00Z"),
      sig("contacts_opened", "2026-12-12T09:00:00Z", "b2"),
    ]);
    expect(p.stage).toBe("sent");
  });

  it("shows one brand's signal on both of the creator's applications to it", () => {
    const signals = [sig("contacts_opened", "2026-12-12T09:00:00Z")];
    expect(buildProgress(app(), signals).stage).toBe("contact");
    expect(buildProgress(app({ created_at: "2026-12-11T10:00:00Z" }), signals).stage).toBe("contact");
  });

  it("shows nothing past sent for a brand that is not approved", () => {
    const p = buildProgress(app({ brand_approved: false, seen_at: "2026-12-11T08:00:00Z" }), [
      sig("contacts_opened", "2026-12-12T09:00:00Z"),
    ]);
    expect(p.stage).toBe("sent");
  });

  it("ends at the result with its own time", () => {
    const p = buildProgress(app({ result: "declined", result_at: "2026-12-13T12:00:00Z" }), [
      sig("instagram_clicked", "2026-12-12T09:00:00Z"),
      sig("contacts_opened", "2026-12-14T09:00:00Z"),
    ]);
    expect(p).toMatchObject({ stage: "result", latest: "declined", latest_at: "2026-12-13T12:00:00Z" });
    expect(p.events).toEqual(["sent", "instagram_clicked", "declined"]);
    expect(p.at).toEqual({
      sent: "2026-12-10T10:00:00Z",
      instagram_clicked: "2026-12-12T09:00:00Z",
      declined: "2026-12-13T12:00:00Z",
    });
  });

  it("adds up how many times the brand did it, and says nothing about once", () => {
    const p = buildProgress(app(), [
      { ...sig("instagram_clicked", "2026-12-12T09:00:00Z"), times: 2 },
      { ...sig("instagram_clicked", "2026-12-20T09:00:00Z"), times: 3 },
      sig("profile_viewed", "2026-12-12T09:00:00Z"),
      { ...sig("contacts_opened", "2026-12-09T09:00:00Z"), times: 4 },
    ]);
    expect(p.times).toEqual({ instagram_clicked: 5 });
  });
});
