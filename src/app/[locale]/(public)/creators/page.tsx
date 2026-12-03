import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CreatorDirectoryView } from "@/features/creators/components/creator-directory";
import { routing, toLocale } from "@/i18n/routing";

/** Static metadata only (no data): the creators page's link preview and search listing. */
export async function generateMetadata({ params }: PageProps<"/[locale]/creators">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: toLocale(locale), namespace: "creatorsPage" });
  const title = t("metaTitle");
  const description = t("metaDescription");
  return {
    title,
    description,
    alternates: {
      canonical: `/${locale}/creators`,
      languages: Object.fromEntries(routing.locales.map((l) => [l, `/${l}/creators`])),
    },
    openGraph: { title, description },
  };
}

export default function Page() {
  return <CreatorDirectoryView />;
}
