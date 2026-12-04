import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { toLocale } from "@/i18n/routing";
import { alternates } from "@/lib/seo";
import { BoardPage } from "./board-page";

/** The board's link preview and search listing (D11). Body: see BoardPage (SEO prefetch). */
export async function generateMetadata({ params }: PageProps<"/[locale]/campaigns">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: toLocale(locale), namespace: "board" });
  const title = t("metaTitle");
  const description = t("metaDescription");
  return {
    title,
    description,
    alternates: alternates(toLocale(locale), "/campaigns"),
    openGraph: { title, description },
  };
}

export default async function Page({ params, searchParams }: PageProps<"/[locale]/campaigns">) {
  return <BoardPage locale={toLocale((await params).locale)} searchParams={searchParams} />;
}
