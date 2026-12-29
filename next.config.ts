import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/** Our Supabase project's host; any project when the variable is missing (a build without env). */
function supabaseHost() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return url ? new URL(url).hostname : "*.supabase.co";
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Blog articles are read from content/blog (src/server/blog.ts); ship them with the sitemap.
  // The media kit PNG (/api/tools/media-kit) draws with Geist from assets/fonts.
  outputFileTracingIncludes: {
    "/**": ["./content/blog/**/*"],
    "/api/tools/media-kit": ["./assets/fonts/*.ttf"],
  },
  images: {
    // Public files of our own project only (src/lib/image.ts). They never change under the same URL, so a
    // resized copy is kept for a year on a volume that survives deploys.
    remotePatterns: [
      {
        protocol: "https",
        hostname: supabaseHost(),
        pathname: "/storage/v1/object/public/**",
      },
    ],
    minimumCacheTTL: 31_536_000,
    maximumDiskCacheSize: 500_000_000,
  },
  // PostHog through our own domain (/ingest), so ad blockers don't drop pageviews, replays and
  // the anonymous id that joins board views to the sign-up. EU cloud.
  async rewrites() {
    return [
      { source: "/ingest/static/:path*", destination: "https://eu-assets.i.posthog.com/static/:path*" },
      { source: "/ingest/array/:path*", destination: "https://eu-assets.i.posthog.com/array/:path*" },
      { source: "/ingest/:path*", destination: "https://eu.i.posthog.com/:path*" },
    ];
  },
  // Creator pages moved to /@handle (founders, 2026-12-27). Links already shared keep working. Temporary
  // redirects on purpose: browsers never forget a permanent one, and these pages aren't in search anyway.
  async redirects() {
    const moved = (from: string, to: string) => ({ source: from, destination: to, permanent: false });
    return [
      moved("/creator/:handle", "/@:handle"),
      moved("/creator/:handle/:folder", "/@:handle/:folder"),
      moved("/:locale(az|ru|en)/creator/:handle", "/:locale/@:handle"),
      moved("/:locale(az|ru|en)/creator/:handle/:folder", "/:locale/@:handle/:folder"),
    ];
  },
  // PostHog calls end in a slash (/ingest/e/); a redirect would break them.
  skipTrailingSlashRedirect: true,
};

export default withNextIntl(nextConfig);
