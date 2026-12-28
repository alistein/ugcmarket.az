import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { confirmPage, isOwnForm, linkNext, parseConfirmLink } from "./confirm-link";

const SITE = "https://ugcmarket.az";
const callback = (next: string) => `${SITE}/api/auth/callback?next=${encodeURIComponent(next)}`;
const query = (o: Record<string, string>) => new URLSearchParams(o);

describe("linkNext (destination inside the e-mail link)", () => {
  it("reads next from the callback URL Supabase puts in {{ .RedirectTo }}", () => {
    expect(linkNext(query({ redirect_to: callback("/az/invite/abc?x=1&y=2") }))).toBe(
      "/az/invite/abc?x=1&y=2",
    );
  });

  it("also works when the template value was not escaped", () => {
    const params = new URLSearchParams(`token_hash=h&type=email&redirect_to=${callback("/ru/invite/abc")}`);
    expect(linkNext(params)).toBe("/ru/invite/abc");
  });

  it.each([
    [{}],
    [{ redirect_to: "" }],
    [{ redirect_to: SITE }],
    [{ redirect_to: "not a url" }],
    [{ redirect_to: "https://evil.com/az/brand" }],
    [{ redirect_to: callback("https://evil.com") }],
    [{ redirect_to: callback("//evil.com") }],
    [{ redirect_to: callback("/api/auth/callback") }],
    [{ next: "//evil.com" }],
  ])("gives nothing for %j", (o) => {
    expect(linkNext(query(o as Record<string, string>))).toBe("");
  });
});

describe("parseConfirmLink", () => {
  it.each(["email", "signup", "magiclink", "recovery", "email_change"])("accepts an old %s link", (type) => {
    expect(parseConfirmLink(query({ token_hash: "pkce_abc", type }))).toEqual({
      token_hash: "pkce_abc",
      type,
      next: "",
    });
  });

  it("refuses a missing token and an unknown type", () => {
    expect(parseConfirmLink(query({ type: "email" }))).toBeNull();
    expect(parseConfirmLink(query({ token_hash: "h", type: "sms" }))).toBeNull();
  });
});

describe("isOwnForm (login CSRF)", () => {
  const post = (headers: Record<string, string>) =>
    isOwnForm(new Request("https://localhost:8080/api/auth/confirm", { method: "POST", headers }), SITE);

  it("accepts our own page, also behind the proxy", () => {
    expect(post({ "sec-fetch-site": "same-origin" })).toBe(true);
    expect(post({ origin: SITE })).toBe(true);
    expect(post({ origin: "http://127.0.0.1:3000", host: "127.0.0.1:3000" })).toBe(true);
  });

  it("refuses other sites and unknown senders", () => {
    expect(post({ "sec-fetch-site": "cross-site", origin: SITE })).toBe(false);
    expect(post({ "sec-fetch-site": "same-site" })).toBe(false);
    expect(post({ origin: "https://evil.com" })).toBe(false);
    expect(post({ origin: "null" })).toBe(false);
    expect(post({})).toBe(false);
  });
});

describe("confirmPage", () => {
  it("escapes values and keeps the token out of the referrer", async () => {
    const res = confirmPage({ token_hash: '"><script>x</script>', type: "email", next: "/az/brand" }, "az", {
      title: "T",
      body: "<b>",
      button: "B",
    });
    const html = await res.text();
    expect(html).not.toContain("<script>x");
    expect(html).not.toContain("<b>");
    expect(html).toContain('method="post"');
    expect(res.headers.get("referrer-policy")).toBe("strict-origin");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
  });
});
