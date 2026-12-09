import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { abs, alternates, breadcrumbs, SITE_NAME } from "@/lib/seo";
import { type ToolKey, toolPath } from "@/features/tools/tools";

/** Metadata of one free tool page: title, description, canonical + hreflang, link preview. */
export async function toolMetadata(locale: Locale, key: ToolKey): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: `tools.${key}` });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: alternates(locale, toolPath(key)),
    openGraph: { title: t("metaTitle"), description: t("metaDescription") },
  };
}

/** Breadcrumbs (site → tools → this tool) and the tool as a free WebApplication. */
export async function toolLd(locale: Locale, key: ToolKey) {
  const t = await getTranslations({ locale, namespace: "tools" });
  const url = `/${locale}${toolPath(key)}`;
  return [
    breadcrumbs([
      [SITE_NAME, `/${locale}`],
      [t("hub.kicker"), `/${locale}/tools`],
      [t(`${key}.name`), url],
    ]),
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: t(`${key}.metaTitle`),
      description: t(`${key}.metaDescription`),
      url: abs(url),
      inLanguage: locale,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Any",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "AZN" },
      publisher: { "@id": abs("/#organization") },
    },
  ];
}

/** The page's FAQ from messages `tools.<key>.faq.q1/a1…`. */
export async function toolFaq(locale: Locale, key: ToolKey, count: number) {
  const t = await getTranslations({ locale, namespace: `tools.${key}.faq` });
  // Pages have 2 or 3 questions; the key type only knows the ones every page has.
  return Array.from({ length: count }, (_, i) => ({
    q: t(`q${i + 1}` as "q1"),
    a: t(`a${i + 1}` as "a1"),
  }));
}
