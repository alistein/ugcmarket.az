import "server-only";
import { routing } from "@/i18n/routing";
import { env } from "@/lib/env";

/**
 * IndexNow (wiki decisions/seo D6): tells Bing, Yandex and the other IndexNow engines that pages
 * changed, so new listings show up in hours, not weeks. Google doesn't take part; it reads the
 * sitemap. The key is public by design: the engines check it at /<key>.txt (public/).
 */
export const INDEXNOW_KEY = "7355eb0ddc4b967d8b820bfe5cc1656b";

/** Only the production site submits (previews and localhost would poison the engines' view). */
const enabled = () => process.env.VERCEL_ENV === "production" && env.siteUrl.startsWith("https://");

/** Locale-free paths ("/campaigns/x") → the page in every locale. */
export const inAllLocales = (paths: string[]) =>
  paths.flatMap((p) => routing.locales.map((l) => `${env.siteUrl}/${l}${p === "/" ? "" : p}`));

/** Submits up to 10 000 URLs. Never throws: indexing is best effort. */
export async function submitToIndexNow(urls: string[]) {
  if (!enabled() || urls.length === 0) return { submitted: 0 };
  const host = new URL(env.siteUrl).host;
  try {
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host,
        key: INDEXNOW_KEY,
        keyLocation: `${env.siteUrl}/${INDEXNOW_KEY}.txt`,
        urlList: [...new Set(urls)].slice(0, 10_000),
      }),
    });
    if (!res.ok) console.warn("indexnow: HTTP", res.status);
    return { submitted: res.ok ? urls.length : 0 };
  } catch (e) {
    console.warn("indexnow: failed", e);
    return { submitted: 0 };
  }
}
