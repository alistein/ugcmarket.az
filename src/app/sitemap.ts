import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { abs, languages, SEO_CATEGORIES, SEO_CITIES } from "@/lib/seo";
import { TOOLS } from "@/features/tools/tools";
import { allPosts } from "@/server/blog";
import { sitemapData } from "@/server/seo/sitemap-data";

/**
 * /sitemap.xml (wiki decisions/seo D6): every public page in az, ru and en with hreflang
 * alternates. Google, Bing and Yandex read it; listings also go to IndexNow when they change.
 * Creators are never listed (D2).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];
  const page = (
    path: string,
    o: { updated?: string; changeFrequency?: "daily" | "weekly" | "monthly"; priority?: number } = {},
  ) => {
    for (const l of routing.locales)
      entries.push({
        url: abs(`/${l}${path === "/" ? "" : path}`),
        lastModified: o.updated,
        changeFrequency: o.changeFrequency,
        priority: o.priority,
        alternates: { languages: languages(path, true) },
      });
  };

  page("/", { changeFrequency: "weekly", priority: 1 });
  page("/campaigns", { changeFrequency: "daily", priority: 0.9 });
  SEO_CATEGORIES.forEach((c) =>
    page(`/campaigns/category/${c}`, { changeFrequency: "daily", priority: 0.7 }),
  );
  SEO_CITIES.forEach((c) => page(`/campaigns/city/${c}`, { changeFrequency: "daily", priority: 0.7 }));
  page("/blog", { changeFrequency: "weekly", priority: 0.6 });
  page("/tools", { changeFrequency: "monthly", priority: 0.6 });
  TOOLS.forEach((x) => page(`/tools/${x.slug}`, { changeFrequency: "monthly", priority: 0.6 }));
  page("/terms", { changeFrequency: "monthly", priority: 0.2 });
  page("/privacy", { changeFrequency: "monthly", priority: 0.2 });

  // Blog: each language has its own slug, tied together by post id.
  const posts = allPosts();
  for (const p of posts) {
    const tr = posts.filter((o) => o.id === p.id);
    const alt = Object.fromEntries(tr.map((o) => [o.locale, abs(`/${o.locale}/blog/${o.slug}`)]));
    const def = tr.find((o) => o.locale === routing.defaultLocale);
    if (def) alt["x-default"] = abs(`/${def.locale}/blog/${def.slug}`);
    entries.push({
      url: abs(`/${p.locale}/blog/${p.slug}`),
      lastModified: p.date,
      changeFrequency: "monthly",
      priority: 0.7,
      alternates: { languages: alt },
    });
  }

  // Listings and brand pages. A database hiccup must not take the static part down.
  const data = await sitemapData().catch(() => null);
  data?.listings.forEach((l) =>
    page(l.path, { updated: l.updated, changeFrequency: "daily", priority: 0.8 }),
  );
  data?.brands.forEach((b) => page(b.path, { updated: b.updated, changeFrequency: "weekly", priority: 0.6 }));

  return entries;
}
