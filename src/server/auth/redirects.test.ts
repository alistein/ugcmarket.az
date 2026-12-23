import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { authRedirect, loginWithError, nextOf } from "./redirects";

/** What a route handler sees on Railway: the server's own address, not ugcmarket.az. */
const behindProxy = (query: string) => new Request(`https://localhost:8080/api/auth/callback${query}`);

describe("auth redirects", () => {
  it("never leak the internal host", () => {
    const res = authRedirect(nextOf(behindProxy("?next=/az/brand"), "az"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("/az/onboarding?next=%2Faz%2Fbrand");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });

  it("send errors to the login page of the locale", () => {
    expect(loginWithError("ru", "link_expired").headers.get("location")).toBe("/ru/login?error=link_expired");
  });

  it("stay on our site for a foreign next", () => {
    for (const next of ["https://evil.com", "//evil.com", "/.//evil.com"]) {
      const location = nextOf(behindProxy(`?next=${encodeURIComponent(next)}`), "az");
      expect(location.startsWith("/az/onboarding")).toBe(true);
    }
  });
});
