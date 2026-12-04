import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { DynamicMarker } from "@/components/shared/dynamic-marker";
import { JsonLd } from "@/components/shared/json-ld";
import { BrandPageView } from "@/features/campaigns/components/brand-page";
import { campaignKeys } from "@/features/campaigns/keys";
import { toLocale } from "@/i18n/routing";
import { abs, alternates, breadcrumbs, SITE_NAME } from "@/lib/seo";
import { viewBrandPage } from "@/server/services/campaigns";
import { isSignedOut, Seeded } from "@/server/seo/prefetch";

type Params = PageProps<"/[locale]/brands/[slug]">["params"];

const SIGNED_OUT = { user: null, brandId: null, creatorId: null };

/**
 * AGREED EXCEPTION (wiki decisions/seo D1, D3): metadata and, for signed-out visitors, the body
 * are read on the server with the same service as GET /api/brands/[slug]. Public fields only.
 */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  const t = await getTranslations({ locale: toLocale(locale), namespace: "seo.brand" });
  const page = await viewBrandPage(slug, SIGNED_OUT).catch(() => null);
  if (!page) return { title: t("notFound"), robots: { index: false } };
  const { brand } = page;
  const description = t("metaDescription", { brand: brand.name });
  return {
    title: brand.name,
    description,
    // A brand with nothing open is a thin page: reachable, but kept out of search until it posts.
    ...(page.listings.length === 0 && { robots: { index: false, follow: true } }),
    alternates: alternates(toLocale(locale), `/brands/${brand.slug}`),
    openGraph: { title: brand.name, description, images: brand.logo_url ? [brand.logo_url] : [] },
  };
}

async function Prefetched({ params, children }: { params: Params; children: React.ReactNode }) {
  if (!(await isSignedOut())) return children;
  const { locale: raw, slug } = await params;
  const page = await viewBrandPage(slug, SIGNED_OUT).catch(() => null);
  if (!page) return children;
  const locale = toLocale(raw);
  const tb = await getTranslations({ locale, namespace: "board" });
  const path = `/${locale}/brands/${page.brand.slug}`;
  const ld = [
    breadcrumbs([
      [SITE_NAME, `/${locale}`],
      [tb("metaTitle"), `/${locale}/campaigns`],
      [page.brand.name, path],
    ]),
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: page.brand.name,
      url: abs(path),
      ...(page.brand.logo_url && { logo: page.brand.logo_url }),
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      itemListElement: page.listings.map((l, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: abs(`/${locale}/campaigns/${l.slug ?? l.id}`),
        name: l.title,
      })),
    },
  ];
  return (
    <>
      <JsonLd data={ld} />
      <Seeded entries={[[campaignKeys.brandPage(slug, "out"), page]]}>{children}</Seeded>
    </>
  );
}

export default function Page({ params }: { params: Params }) {
  // Suspense required: the view reads the URL (useParams) and the prefetch reads cookies.
  return (
    <>
      <DynamicMarker />
      <Suspense>
        <Prefetched params={params}>
          <BrandPageView />
        </Prefetched>
      </Suspense>
    </>
  );
}
