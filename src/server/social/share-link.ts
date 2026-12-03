import { checkPortfolioUrl } from "@/schemas/creator";

const MAX_HOPS = 3;
const TIMEOUT_MS = 5000;

/**
 * Follow an Instagram share link (instagram.com/share/…) to the post it points at, and return that
 * post's link in our stored form ("https://www.instagram.com/reel/ID/"). Instagram answers without a
 * login with a 302 to /reel/ID/. When it sends us to the login page instead (it can do that to
 * server IPs), the post is in its `next` parameter if anywhere. Null when we can't get to a post.
 */
export async function resolveInstagramShareLink(
  url: string,
  fetchFn: typeof fetch = fetch,
): Promise<string | null> {
  let current = url;
  try {
    for (let hop = 0; hop < MAX_HOPS; hop++) {
      const res = await fetchFn(current, {
        method: "HEAD",
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { "user-agent": "Mozilla/5.0 (compatible; UGCMarket/1.0)" },
      });
      const location = res.headers.get("location");
      if (!location) return null;
      const next = new URL(location, current);
      if (!/(^|\.)instagram\.com$/i.test(next.hostname)) return null;

      for (const candidate of [next.toString(), loginTarget(next)]) {
        if (!candidate) continue;
        const checked = checkPortfolioUrl(candidate);
        if (checked.ok && !checked.shared) return checked.url;
      }
      current = next.toString();
    }
  } catch {
    return null;
  }
  return null;
}

/** "/accounts/login/?next=/reel/ID/" → "https://www.instagram.com/reel/ID/" */
function loginTarget(url: URL) {
  const next = url.searchParams.get("next");
  return next?.startsWith("/") ? `https://www.instagram.com${next}` : null;
}
