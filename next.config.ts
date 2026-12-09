import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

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
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co" }],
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
  // PostHog calls end in a slash (/ingest/e/); a redirect would break them.
  skipTrailingSlashRedirect: true,
};

export default withNextIntl(nextConfig);
