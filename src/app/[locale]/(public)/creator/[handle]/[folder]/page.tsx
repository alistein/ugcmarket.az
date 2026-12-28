import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { DynamicMarker } from "@/components/shared/dynamic-marker";
import { PortfolioFolderView } from "@/features/portfolio/components/views";
import { portfolioKeys } from "@/features/portfolio/keys";
import { toLocale } from "@/i18n/routing";
import { getFolderForViewer } from "@/server/services/portfolio";
import { isSignedOut, Seeded } from "@/server/seo/prefetch";

type Params = PageProps<"/[locale]/creator/[handle]/[folder]">["params"];

/** One folder of a creator's portfolio, at /@handle/folder. Same rules and exception as the page above it. */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, handle, folder } = await params;
  const t = await getTranslations({ locale: toLocale(locale) });
  const page = await getFolderForViewer(null, handle, folder).catch(() => null);
  if (!page) return { title: t("meta.notFound"), robots: { index: false } };
  const who = { name: page.creator.display_name, handle: page.creator.handle };
  // "Hamısı" alone says little in a link preview: there it is "Bütün videolar".
  const folderName =
    page.folder.kind === "all"
      ? t("portfolio.videos.all")
      : page.folder.kind === "collabs"
        ? t("portfolio.folders.collabs")
        : page.folder.name;
  const title = t("portfolio.meta.folderTitle", { folder: folderName, name: who.name });
  const description = page.folder.description ?? t("portfolio.meta.folderDescription", who);
  const cover = page.videos.find((v) => v.cover_url)?.cover_url ?? page.creator.avatar_url;
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, type: "profile", images: cover ? [cover] : [] },
  };
}

async function Prefetched({ params, children }: { params: Params; children: React.ReactNode }) {
  if (!(await isSignedOut())) return children;
  const { handle, folder } = await params;
  const page = await getFolderForViewer(null, handle, folder).catch(() => null);
  if (!page) return children;
  return <Seeded entries={[[portfolioKeys.folder(handle, folder, null), page]]}>{children}</Seeded>;
}

export default function Page({ params }: { params: Params }) {
  return (
    <>
      <DynamicMarker />
      <Suspense>
        <Prefetched params={params}>
          <PortfolioFolderView />
        </Prefetched>
      </Suspense>
    </>
  );
}
