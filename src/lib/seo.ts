import { routing, type Locale } from "@/i18n/routing";
import { env } from "@/lib/env";
import type { CITIES, CREATOR_CATEGORIES } from "@/schemas";

/**
 * SEO helpers shared by pages, the sitemap and JSON-LD (wiki decisions/seo).
 * Paths are locale-free ("/campaigns/x"); every public page exists in az, ru and en.
 */

export const SITE_NAME = "UGCMarket";

/** Absolute URL on the site, e.g. abs("/az/campaigns"). */
export function abs(path: string) {
  return new URL(path, env.siteUrl).toString();
}

/** hreflang map for one page: every locale plus x-default (Azerbaijani). */
export function languages(path: string, absolute = false) {
  const url = (p: string) => (absolute ? abs(p) : p);
  const suffix = path === "/" ? "" : path;
  return {
    ...Object.fromEntries(routing.locales.map((l) => [l, url(`/${l}${suffix}`)])),
    "x-default": url(`/${routing.defaultLocale}${suffix}`),
  };
}

/** `alternates` for generateMetadata: canonical in the page's own locale + hreflang. */
export function alternates(locale: Locale, path: string) {
  const suffix = path === "/" ? "" : path;
  return { canonical: `/${locale}${suffix}`, languages: languages(path) };
}

/** Listing categories that get their own page (search demand in Azerbaijan, D4). */
export const SEO_CATEGORIES = [
  "beauty",
  "fashion",
  "food",
  "restaurants",
  "home",
  "family",
  "fitness",
  "tech",
  "travel",
  "education",
  "auto",
  "lifestyle",
] as const satisfies readonly (typeof CREATOR_CATEGORIES)[number][];
export type SeoCategory = (typeof SEO_CATEGORIES)[number];

/** Cities that get their own page. Others have too few listings to be worth a page yet. */
export const SEO_CITIES = ["baku", "ganja", "sumgait"] as const satisfies readonly (typeof CITIES)[number][];
export type SeoCity = (typeof SEO_CITIES)[number];

export const isSeoCategory = (v: string): v is SeoCategory =>
  (SEO_CATEGORIES as readonly string[]).includes(v);
export const isSeoCity = (v: string): v is SeoCity => (SEO_CITIES as readonly string[]).includes(v);

/** Schema.org BreadcrumbList from [name, locale-prefixed path] pairs. */
export function breadcrumbs(items: [name: string, path: string][]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, path], i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: abs(path),
    })),
  };
}

/** The site as an organization (landing, and the publisher of blog posts). */
export function organization() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": abs("/#organization"),
    name: SITE_NAME,
    url: abs("/"),
    logo: abs("/brand/app-icon-1024.png"),
    areaServed: { "@type": "Country", name: "Azerbaijan" },
  };
}
