import { beforeEach, describe, expect, it, vi } from "vitest";

const sent = vi.hoisted(() => ({ calls: [] as unknown[][] }));

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("@/lib/env", () => ({ env: { posthogKey: "k", posthogHost: "", siteUrl: "https://ugcmarket.az/" } }));
vi.mock("posthog-node", () => ({
  PostHog: class {
    captureException(...args: unknown[]) {
      sent.calls.push(args);
    }
    flush() {}
  },
}));

import { reportedPath, trackException } from "./analytics";
import { denied } from "./http/denied";

beforeEach(() => {
  sent.calls = [];
});

describe("trackException", () => {
  it("reports the public address, not the server's internal host", () => {
    trackException(
      new Error("x"),
      new Request("https://localhost:8080/api/campaigns?city=baku", { method: "POST" }),
    );
    expect(sent.calls[0]![2]).toEqual({
      $current_url: "https://ugcmarket.az/api/campaigns?city=baku",
      method: "POST",
      path: "/api/campaigns",
    });
  });

  it.each([
    ["/api/auth/confirm?token_hash=abc&type=email&next=%2Fme", "/api/auth/confirm?type=email&next=%2Fme"],
    ["/api/auth/callback?code=abc", "/api/auth/callback"],
    ["/api/invites/s3cret/accept", "/api/invites/[token]/accept"],
    ["/api/email-settings/s3cret?kind=brand", "/api/email-settings/[token]?kind=brand"],
    ["/api/brand/invites/42", "/api/brand/invites/42"],
  ])("leaves tokens out of %s", (path, reported) => {
    expect(reportedPath(`https://localhost:8080${path}`)).toBe(reported);
  });
});

describe("denied", () => {
  it("is the usual 403, logged and reported with the operation and the database code only", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const cause = { code: "42501", message: "row for ali@example.com", details: "secret" };
    expect(denied("posts.insert", cause)).toMatchObject({ status: 403, message: "errors.forbidden" });
    expect(log).toHaveBeenCalledWith("[denied] posts.insert", "42501");
    const [error, id, props] = sent.calls[0]!;
    expect((error as Error).message).toBe("Denied: posts.insert (42501)");
    expect(id).toBeUndefined();
    expect(props).toEqual({ operation: "posts.insert", db_code: "42501" });
    log.mockRestore();
  });
});
