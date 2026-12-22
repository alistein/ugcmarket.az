import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { summaryWindowEnd, toPrefs } from "./brand-notifications";
import { maskEmail } from "./email-settings";

describe("brand e-mail settings", () => {
  it("reads a missing row as the defaults: up to 5 a day, summary on", () => {
    expect(toPrefs(null)).toEqual({
      new_application_mode: "capped5",
      daily_summary: true,
      post_submitted: true,
      deadline_soon: true,
      team_joined: true,
      chat_messages: true,
    });
  });

  it("leaves the chat switch out when a row was read without its column", () => {
    expect(toPrefs({ new_application_mode: "each" })).not.toHaveProperty("chat_messages");
    expect(toPrefs({ chat_messages: false }).chat_messages).toBe(false);
  });

  it("reads the old switch before the migration, and the mode after it", () => {
    expect(toPrefs({ new_application: false, deadline_soon: false }).new_application_mode).toBe("off");
    expect(toPrefs({ new_application: false, deadline_soon: false }).deadline_soon).toBe(false);
    expect(toPrefs({ new_application: false, new_application_mode: "each" }).new_application_mode).toBe(
      "each",
    );
    expect(toPrefs({ new_application_mode: "nonsense" }).new_application_mode).toBe("capped5");
  });

  it("ends the summary window at the latest 19:00 Baku (15:00 UTC)", () => {
    expect(summaryWindowEnd(new Date("2026-12-08T15:00:30Z")).toISOString()).toBe("2026-12-08T15:00:00.000Z");
    expect(summaryWindowEnd(new Date("2026-12-08T14:59:00Z")).toISOString()).toBe("2026-12-07T15:00:00.000Z");
  });

  it("masks the e-mail on the settings page", () => {
    expect(maskEmail("aysel@example.com")).toBe("a***@example.com");
    expect(maskEmail("broken")).toBe("***");
  });
});
