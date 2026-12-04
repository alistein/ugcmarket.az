import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/shared/json-ld";
import { PublicHeader } from "@/components/shared/public-header";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@/i18n/navigation";
import { routing, toLocale } from "@/i18n/routing";
import { abs, breadcrumbs, organization, SITE_NAME } from "@/lib/seo";
import { allPosts, getPost, listPosts, translatedSlug, translationsOf } from "@/server/blog";
import { PostGrid } from "@/features/blog/components/blog-index";
import { PostCover } from "@/features/blog/components/post-cover";
import { BlogCta } from "@/features/blog/components/blog-cta";
import { byPostOrder, topicOf } from "@/features/blog/covers";

type Props = PageProps<"/[locale]/blog/[slug]">;

/** The whole page depends on the URL segment (a closed, prerendered list), so it may block. */
export const instant = false;

/** Every article in its own language and slug, built at build time. */
export function generateStaticParams({ params }: { params: { locale: string } }) {
  return allPosts()
    .filter((p) => p.locale === params.locale)
    .map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale = toLocale(raw);
  const post = getPost(locale, slug);
  if (!post) return { robots: { index: false } };
  // hreflang by post id: each language has its own slug.
  const tr = translationsOf(post.id);
  const languages: Record<string, string> = Object.fromEntries(
    Object.entries(tr).map(([l, s]) => [l, `/${l}/blog/${s}`]),
  );
  const fallback = tr[routing.defaultLocale];
  if (fallback) languages["x-default"] = `/${routing.defaultLocale}/blog/${fallback}`;
  return {
    title: post.title,
    description: post.description,
    keywords: post.keywords,
    alternates: { canonical: `/${locale}/blog/${post.slug}`, languages },
    openGraph: {
      type: "article",
      title: post.title,
      description: post.description,
      publishedTime: post.date,
      images: ["/brand/link-preview-1200x630.png"],
    },
  };
}

/**
 * Article typography. Body at 0 tracking, headings tighter (Apple type); links coral-underlined.
 * The Markdown is ours (content/blog), so its HTML is trusted.
 */
const prose = [
  "text-[1.0625rem] leading-[1.7] text-foreground/90",
  "[&_p]:mt-5 [&>*:first-child]:mt-0",
  "[&_h2]:mt-12 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-[-0.025em] [&_h2]:text-foreground [&_h2]:text-balance",
  "[&_h3]:mt-8 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:tracking-[-0.015em] [&_h3]:text-foreground",
  "[&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:mt-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:mt-2 [&_li]:pl-1",
  "[&_a]:font-medium [&_a]:text-foreground [&_a]:underline [&_a]:decoration-primary/60 [&_a]:underline-offset-4 [&_a:hover]:decoration-primary",
  "[&_strong]:font-semibold [&_strong]:text-foreground",
  "[&_blockquote]:mt-5 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-4 [&_blockquote]:text-muted-foreground",
  "[&_table]:mt-5 [&_table]:w-full [&_table]:text-left [&_table]:text-base [&_th]:border-b [&_th]:border-border [&_th]:py-2 [&_th]:pr-4 [&_th]:font-semibold [&_td]:border-b [&_td]:border-border/60 [&_td]:py-2 [&_td]:pr-4 [&_td]:align-top",
  "[&_hr]:my-10 [&_hr]:border-border",
].join(" ");

export default async function Page({ params }: Props) {
  const { locale: raw, slug } = await params;
  const locale = toLocale(raw);
  const post = getPost(locale, slug);
  if (!post) {
    // Switched language on an article: go to the same article's slug in this language.
    const other = translatedSlug(locale, slug);
    if (other) permanentRedirect(`/${locale}/blog/${other}`);
    notFound();
  }
  const t = await getTranslations({ locale, namespace: "seo.blog" });
  const path = `/${locale}/blog/${post.slug}`;
  const more = listPosts(locale)
    .filter((p) => p.id !== post.id)
    .sort(byPostOrder);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "Asia/Baku" }).format(
    new Date(post.date),
  );

  const ld: object[] = [
    breadcrumbs([
      [SITE_NAME, `/${locale}`],
      [t("title"), `/${locale}/blog`],
      [post.title, path],
    ]),
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: post.title,
      description: post.description,
      keywords: post.keywords.join(", "),
      inLanguage: locale,
      datePublished: post.date,
      dateModified: post.date,
      mainEntityOfPage: abs(path),
      image: abs("/brand/link-preview-1200x630.png"),
      author: { "@type": "Organization", name: SITE_NAME, url: abs("/") },
      publisher: organization(),
    },
  ];
  if (post.faq.length)
    ld.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: post.faq.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    });

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <JsonLd data={ld} />
      <PublicHeader className="mx-auto flex w-full max-w-3xl items-center gap-2 px-4 py-4" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-6 pb-20">
        <nav className="text-sm text-muted-foreground">
          <Link href="/blog" className="underline-offset-4 hover:text-foreground hover:underline">
            {t("title")}
          </Link>
        </nav>
        <article className="mt-4">
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-balance break-words sm:text-[2.5rem] sm:leading-tight">
            {post.title}
          </h1>
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            <time dateTime={post.date}>{date}</time> · {t("readingTime", { minutes: post.minutes })}
          </p>
          <PostCover id={post.id} className="-mx-4 mt-8 sm:mx-0 sm:rounded-[1.375rem]" />
          <div className={`mt-10 ${prose}`} dangerouslySetInnerHTML={{ __html: post.html }} />
        </article>
      </main>
      <div className="mx-auto w-full max-w-6xl px-4 pb-24">
        <BlogCta lead={topicOf(post.id) === "creators" ? "creator" : "brand"} />
        {more.length > 0 && (
          <section className="mt-16">
            <div className="mb-5 flex items-baseline justify-between gap-4">
              <h2 className="text-2xl font-semibold tracking-[-0.025em]">{t("more")}</h2>
              <Link
                href="/blog"
                className="flex shrink-0 items-center gap-1 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                {t("allArticles")}
                <HugeiconsIcon icon={ArrowRight01Icon} strokeWidth={2} className="size-4" />
              </Link>
            </div>
            <PostGrid posts={more.slice(0, 3)} />
          </section>
        )}
      </div>
    </div>
  );
}
