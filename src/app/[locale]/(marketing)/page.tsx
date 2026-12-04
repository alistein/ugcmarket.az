import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/shared/json-ld";
import { Landing } from "@/features/landing/components/landing";
import { toLocale } from "@/i18n/routing";
import { abs, alternates, organization, SITE_NAME } from "@/lib/seo";

/** Canonical, hreflang and site-level structured data for the landing (wiki decisions/seo). */
export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const locale = toLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    alternates: alternates(locale, "/"),
    openGraph: {
      title: t("title"),
      description: t("description"),
      siteName: SITE_NAME,
      locale,
      images: ["/brand/link-preview-1200x630.png"],
    },
  };
}

export default async function Page({ params }: PageProps<"/[locale]">) {
  const locale = toLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "meta" });
  return (
    <>
      <JsonLd
        data={[
          organization(),
          {
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: SITE_NAME,
            url: abs(`/${locale}`),
            inLanguage: locale,
            description: t("description"),
            publisher: { "@id": abs("/#organization") },
          },
        ]}
      />
      <Landing />
    </>
  );
}
