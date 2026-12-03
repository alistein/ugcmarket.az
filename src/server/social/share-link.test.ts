import { describe, expect, it, vi } from "vitest";
import { resolveInstagramShareLink } from "./share-link";

const SHARE = "https://www.instagram.com/share/BAY4IjUeYW/";
const redirect = (...locations: (string | null)[]) => {
  const fn = vi.fn();
  for (const location of locations)
    fn.mockResolvedValueOnce(
      new Response(null, { status: location ? 302 : 200, headers: location ? { location } : {} }),
    );
  return fn as unknown as typeof fetch;
};

describe("Instagram share link", () => {
  it("follows the redirect to the post and stores its clean link", async () => {
    const f = redirect("https://www.instagram.com/reel/DNlSKZBMird/?knvt=MTRq");
    await expect(resolveInstagramShareLink(SHARE, f)).resolves.toBe(
      "https://www.instagram.com/reel/DNlSKZBMird/",
    );
  });

  it("takes the post from the login page's next parameter", async () => {
    const f = redirect("https://www.instagram.com/accounts/login/?next=%2Freel%2FDNlSKZBMird%2F");
    await expect(resolveInstagramShareLink(SHARE, f)).resolves.toBe(
      "https://www.instagram.com/reel/DNlSKZBMird/",
    );
  });

  it("follows a relative redirect through another share link", async () => {
    const f = redirect("/share/reel/BAY4IjUeYW/", "/p/DgIeBSXoR72/");
    await expect(resolveInstagramShareLink(SHARE, f)).resolves.toBe(
      "https://www.instagram.com/p/DgIeBSXoR72/",
    );
  });

  it.each([
    ["no redirect", redirect(null)],
    ["login page without a post", redirect("https://www.instagram.com/accounts/login/")],
    ["another site", redirect("https://evil.example/reel/DNlSKZBMird/")],
    ["a profile", redirect("https://www.instagram.com/natgeo/")],
    ["a network error", vi.fn().mockRejectedValue(new Error("timeout")) as unknown as typeof fetch],
  ])("null on %s", async (_, f) => {
    await expect(resolveInstagramShareLink(SHARE, f)).resolves.toBeNull();
  });
});
