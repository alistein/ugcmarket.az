import { Suspense } from "react";
import { io } from "next/cache";
import { getTranslations } from "next-intl/server";
import { DynamicMarker } from "@/components/shared/dynamic-marker";
import { JsonLd } from "@/components/shared/json-ld";
import { type BoardScope, ListingBoardView } from "@/features/campaigns/components/listing-board";
import { campaignKeys } from "@/features/campaigns/keys";
import type { Locale } from "@/i18n/routing";
import { abs, breadcrumbs, SITE_NAME } from "@/lib/seo";
import { CampaignFilters, CITIES, LISTING_COMPENSATION_TYPES } from "@/schemas";
import { listBoard } from "@/server/services/campaigns";
import { isSignedOut, Seeded } from "@/server/seo/prefetch";

type Search = Promise<Record<string, string | string[] | undefined>>;

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

/**
 * The board, the category pages and the city pages (wiki decisions/seo D1, D4). For signed-out
 * visitors (bots) the first page is prefetched with the same service as GET /api/campaigns, so
 * the HTML has the listings. The filter object is built exactly like ListingBoardView builds it,
 * so the seeded query key matches.
 */
async function Prefetched({
  scope,
  searchParams,
  children,
}: {
  scope?: BoardScope;
  searchParams: Search;
  children: React.ReactNode;
}) {
  if (!(await isSignedOut())) return children;
  const sp = await searchParams;
  const pay = one(sp.compensation_type);
  const city = one(sp.city);
  const cityFixed = !!scope && "city" in scope.filter;
  const filters = {
    ...scope?.filter,
    ...(pay && (LISTING_COMPENSATION_TYPES as readonly string[]).includes(pay) && { compensation_type: pay }),
    ...(!cityFixed && city && (CITIES as readonly string[]).includes(city) && { city }),
  };
  const parsed = CampaignFilters.safeParse(filters);
  if (!parsed.success) return children;
  // listBoard reads today's date before its first await. A runtime prefetch must stop here, or Next logs it.
  await io();
  // No distinct id: a server render is not a board view (the browser's refetch counts it).
  const page = await listBoard(parsed.data, { user: null, brandId: null, creatorId: null }).catch(() => null);
  if (!page) return children;
  return (
    <Seeded
      entries={[
        [campaignKeys.board(filters as Partial<CampaignFilters>, "out"), { pages: [page], pageParams: [1] }],
      ]}
    >
      {children}
    </Seeded>
  );
}

export async function BoardPage({
  locale,
  scope,
  searchParams,
}: {
  locale: Locale;
  scope?: BoardScope;
  searchParams: Search;
}) {
  const t = await getTranslations({ locale, namespace: "board" });
  const path = `/${locale}${scope?.path ?? "/campaigns"}`;
  const crumbs: [string, string][] = [
    [SITE_NAME, `/${locale}`],
    [t("metaTitle"), `/${locale}/campaigns`],
  ];
  if (scope) crumbs.push([scope.title, path]);
  const ld = [
    breadcrumbs(crumbs),
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: scope?.title ?? t("metaTitle"),
      description: scope?.intro ?? t("metaDescription"),
      url: abs(path),
      inLanguage: locale,
      isPartOf: { "@type": "WebSite", name: SITE_NAME, url: abs("/") },
    },
  ];

  return (
    <>
      <DynamicMarker />
      <JsonLd data={ld} />
      {/* Suspense required: the view reads filters from the URL, the prefetch reads cookies. */}
      <Suspense>
        <Prefetched scope={scope} searchParams={searchParams}>
          <ListingBoardView scope={scope} />
        </Prefetched>
      </Suspense>
    </>
  );
}
