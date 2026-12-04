import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { toLocale, type Locale } from "@/i18n/routing";
import { alternates, isSeoCity, SEO_CITIES, type SeoCity } from "@/lib/seo";
import { BoardPage } from "../../board-page";

type Props = PageProps<"/[locale]/campaigns/city/[city]">;

/** The whole page depends on the URL segment (a closed, prerendered list), so it may block. */
export const instant = false;

/** Listings in one city (plus "any city" ones, like the board filter), wiki decisions/seo D4. */
async function scopeFor(locale: Locale, city: SeoCity) {
  const t = await getTranslations({ locale, namespace: "seo.cities" });
  return {
    path: `/campaigns/city/${city}`,
    filter: { city },
    title: t(`${city}.title`),
    intro: t(`${city}.intro`),
    related: SEO_CITIES.filter((c) => c !== city).map((c) => ({
      href: `/campaigns/city/${c}`,
      label: t(`${c}.title`),
    })),
  };
}

/** A closed list: known at build time, anything else is a 404. */
export function generateStaticParams() {
  return SEO_CITIES.map((city) => ({ city }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, city } = await params;
  if (!isSeoCity(city)) return { robots: { index: false } };
  const scope = await scopeFor(toLocale(locale), city);
  return {
    title: scope.title,
    description: scope.intro,
    alternates: alternates(toLocale(locale), scope.path),
    openGraph: { title: scope.title, description: scope.intro },
  };
}

export default async function Page({ params, searchParams }: Props) {
  const { locale: raw, city } = await params;
  if (!isSeoCity(city)) notFound();
  const locale = toLocale(raw);
  return <BoardPage locale={locale} scope={await scopeFor(locale, city)} searchParams={searchParams} />;
}
