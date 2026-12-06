"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { LoadingState } from "@/components/shared/loading-state";
import { NamedAvatar } from "@/components/shared/named-avatar";
import { PublicHeader } from "@/components/shared/public-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMe } from "@/features/me/hooks";
import { Link } from "@/i18n/navigation";
import { BRAND_CATEGORIES } from "@/schemas";
import { useBrandPage, viewerKey } from "../hooks";
import { CardGridSkeleton, Empty, ListingGrid } from "./listing-board";

/**
 * /brands/[slug]: a brand's public page with its open listings (wiki decisions/seo D3). Public
 * fields only, no contacts. Pay follows the board's rules (server side).
 */
export function BrandPageView() {
  const { slug } = useParams<{ slug: string }>();
  const t = useTranslations("seo.brand");
  const tt = useTranslations("taxonomy");
  const { data: me, isPending: meLoading } = useMe();
  // Wait for `me`: fetching before it is known would run the same request twice.
  const page = useBrandPage(slug, viewerKey(me), !meLoading);
  const brand = page.data?.brand;
  const listings = page.data?.listings ?? [];
  const category =
    brand && (BRAND_CATEGORIES as readonly string[]).includes(brand.category)
      ? tt(`brandCategories.${brand.category as (typeof BRAND_CATEGORIES)[number]}`)
      : brand?.category;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <PublicHeader className="mx-auto flex w-full max-w-7xl items-center gap-2 px-4 py-4" />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-4 pb-28 sm:pb-16">
        {meLoading || page.isPending ? (
          <LoadingState>
            <div className="flex items-center gap-4">
              <Skeleton className="size-16 shrink-0 rounded-[28%]" />
              <div className="grid gap-2">
                <Skeleton className="h-8 w-56" />
                <Skeleton className="h-4 w-32" />
              </div>
            </div>
            <CardGridSkeleton />
          </LoadingState>
        ) : !brand ? (
          <Empty title={t("notFound")} body={t("emptyBody")}>
            <Button variant="outline" nativeButton={false} render={<Link href="/campaigns" />}>
              {t("allListings")}
            </Button>
          </Empty>
        ) : (
          <>
            <div className="flex items-center gap-4">
              <NamedAvatar name={brand.name} src={brand.logo_url} square className="size-16" />
              <div className="min-w-0">
                <h1 className="text-3xl font-semibold tracking-[-0.03em] break-words sm:text-4xl">
                  {brand.name}
                </h1>
                {category && <p className="mt-1 text-muted-foreground">{category}</p>}
              </div>
            </div>
            {brand.about && (
              <p className="mt-5 max-w-2xl text-pretty [overflow-wrap:anywhere] whitespace-pre-line text-foreground/80">
                {brand.about}
              </p>
            )}

            <h2 className="mt-10 text-xl font-semibold tracking-[-0.02em]">
              {t("listings")} <span className="text-muted-foreground tabular-nums">{listings.length}</span>
            </h2>
            {listings.length > 0 ? (
              <ListingGrid items={listings} />
            ) : (
              <Empty title={t("empty")} body={t("emptyBody")}>
                <Button variant="outline" nativeButton={false} render={<Link href="/campaigns" />}>
                  {t("allListings")}
                </Button>
              </Empty>
            )}
          </>
        )}
      </main>
    </div>
  );
}
