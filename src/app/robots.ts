import type { MetadataRoute } from "next";
import { abs } from "@/lib/seo";

/**
 * /robots.txt (wiki decisions/seo). Private areas and auth screens are closed to crawlers.
 * Creator pages are not blocked here on purpose: a blocked page can't show its `noindex`, so
 * they stay crawlable and say noindex themselves (D2).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/ingest/",
        // Creator and brand dashboards ("/az/brand", not the public "/az/brands/…").
        "/*/me$",
        "/*/me/",
        "/*/brand$",
        "/*/brand/",
        "/*/login",
        "/*/signup",
        "/*/onboarding",
        "/*/reset-password",
        "/*/verify-email",
        "/*/ui-kit",
      ],
    },
    sitemap: abs("/sitemap.xml"),
  };
}
