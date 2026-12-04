import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { toLocale, type Locale } from "@/i18n/routing";
import { alternates, isSeoCategory, SEO_CATEGORIES, type SeoCategory } from "@/lib/seo";
import { BoardPage } from "../../board-page";

type Props = PageProps<"/[locale]/campaigns/category/[category]">;

/** The whole page depends on the URL segment (a closed, prerendered list), so it may block. */
export const instant = false;

/** Listings in one category, with its own heading and intro (wiki decisions/seo D4). */
async function scopeFor(locale: Locale, category: SeoCategory) {
  const t = await getTranslations({ locale, namespace: "seo.categories" });
  return {
    path: `/campaigns/category/${category}`,
    filter: { category },
    title: t(`${category}.title`),
    intro: t(`${category}.intro`),
    related: SEO_CATEGORIES.filter((c) => c !== category).map((c) => ({
      href: `/campaigns/category/${c}`,
      label: t(`${c}.title`),
    })),
  };
}

/** A closed list: known at build time, anything else is a 404. */
export function generateStaticParams() {
  return SEO_CATEGORIES.map((category) => ({ category }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, category } = await params;
  if (!isSeoCategory(category)) return { robots: { index: false } };
  const scope = await scopeFor(toLocale(locale), category);
  return {
    title: scope.title,
    description: scope.intro,
    alternates: alternates(toLocale(locale), scope.path),
    openGraph: { title: scope.title, description: scope.intro },
  };
}

export default async function Page({ params, searchParams }: Props) {
  const { locale: raw, category } = await params;
  if (!isSeoCategory(category)) notFound();
  const locale = toLocale(raw);
  return <BoardPage locale={locale} scope={await scopeFor(locale, category)} searchParams={searchParams} />;
}
