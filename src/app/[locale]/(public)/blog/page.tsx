import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/shared/json-ld";
import { PublicHeader } from "@/components/shared/public-header";
import { toLocale } from "@/i18n/routing";
import { abs, alternates, breadcrumbs, SITE_NAME } from "@/lib/seo";
import { listPosts } from "@/server/blog";
import { BlogIndex } from "@/features/blog/components/blog-index";
import { byPostOrder } from "@/features/blog/covers";

/** /blog: every article in this language (wiki decisions/seo D5). Static, from content/blog. */
export async function generateMetadata({ params }: PageProps<"/[locale]/blog">): Promise<Metadata> {
  const locale = toLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "seo.blog" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: alternates(locale, "/blog"),
    openGraph: { title: t("metaTitle"), description: t("metaDescription") },
  };
}

export default async function Page({ params }: PageProps<"/[locale]/blog">) {
  const locale = toLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "seo.blog" });
  const posts = listPosts(locale).sort(byPostOrder);
  const ld = [
    breadcrumbs([
      [SITE_NAME, `/${locale}`],
      [t("title"), `/${locale}/blog`],
    ]),
    {
      "@context": "https://schema.org",
      "@type": "Blog",
      name: t("metaTitle"),
      url: abs(`/${locale}/blog`),
      inLanguage: locale,
      blogPost: posts.map((p) => ({
        "@type": "BlogPosting",
        headline: p.title,
        url: abs(`/${locale}/blog/${p.slug}`),
        datePublished: p.date,
      })),
    },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <JsonLd data={ld} />
      <PublicHeader className="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 py-4" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24">
        <h1 className="text-3xl font-semibold tracking-[-0.03em] text-balance sm:text-4xl">{t("heading")}</h1>
        <p className="mt-2 text-pretty text-muted-foreground">{t("sub")}</p>
        <BlogIndex posts={posts} />
      </main>
    </div>
  );
}
