import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { DynamicMarker } from "@/components/shared/dynamic-marker";
import { PortfolioView } from "@/features/portfolio/components/views";
import { portfolioKeys } from "@/features/portfolio/keys";
import { toLocale } from "@/i18n/routing";
import { getPublicCreator } from "@/server/services/creators";
import { getPortfolioForViewer } from "@/server/services/portfolio";
import { isSignedOut, Seeded } from "@/server/seo/prefetch";

type Params = PageProps<"/[locale]/creator/[handle]">["params"];

/**
 * The creator's portfolio. Its address is /@handle: src/proxy.ts serves it from here, and /creator/handle
 * redirects there (next.config.ts).
 *
 * AGREED EXCEPTION (wiki: project-structure, decisions/seo): metadata, for link previews on
 * Instagram/Telegram, and for signed-out visitors the body, with the same service as
 * GET /api/creators/[handle]/portfolio. Public fields only.
 */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, handle } = await params;
  const t = await getTranslations({ locale: toLocale(locale), namespace: "meta" });
  const creator = await getPublicCreator(handle).catch(() => null);
  if (!creator) return { title: t("notFound"), robots: { index: false } };

  const title = `${creator.display_name} (@${creator.handle})`;
  const tt = await getTranslations({ locale: toLocale(locale), namespace: "taxonomy.cities" });
  const city = tt.has(creator.city as never) ? tt(creator.city as never) : creator.city;
  const description = creator.bio ?? t("creatorDescription", { city });
  return {
    title,
    description,
    // Creators stay out of search engines (scraping, wiki decisions/seo D2). Link previews on
    // Instagram/Telegram still work: they read the tags, not the index.
    robots: { index: false, follow: false },
    openGraph: {
      title,
      description,
      type: "profile",
      images: creator.avatar_url ? [creator.avatar_url] : [],
    },
  };
}

async function Prefetched({ params, children }: { params: Params; children: React.ReactNode }) {
  if (!(await isSignedOut())) return children;
  const { handle } = await params;
  const portfolio = await getPortfolioForViewer(null, handle).catch(() => null);
  if (!portfolio) return children;
  return <Seeded entries={[[portfolioKeys.public(handle, null), portfolio]]}>{children}</Seeded>;
}

export default function Page({ params }: { params: Params }) {
  // Suspense required: the view reads the URL (useParams) and the prefetch reads cookies.
  return (
    <>
      <DynamicMarker />
      <Suspense>
        <Prefetched params={params}>
          <PortfolioView />
        </Prefetched>
      </Suspense>
    </>
  );
}
