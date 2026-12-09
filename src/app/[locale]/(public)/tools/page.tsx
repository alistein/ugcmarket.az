import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/shared/json-ld";
import { ToolPreview } from "@/features/tools/components/tool-preview";
import { ToolShell, toolCard } from "@/features/tools/components/tool-shell";
import { TOOLS, toolPath } from "@/features/tools/tools";
import { Link } from "@/i18n/navigation";
import { toLocale } from "@/i18n/routing";
import { abs, alternates, breadcrumbs, SITE_NAME } from "@/lib/seo";
import { cn } from "@/lib/utils";

/** /tools: the free tools for brands and creators (SEO, wiki decisions/seo). Static. */
export async function generateMetadata({ params }: PageProps<"/[locale]/tools">): Promise<Metadata> {
  const locale = toLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "tools.hub" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: alternates(locale, "/tools"),
    openGraph: { title: t("metaTitle"), description: t("metaDescription") },
  };
}

export default async function Page({ params }: PageProps<"/[locale]/tools">) {
  const locale = toLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "tools" });
  const ld = [
    breadcrumbs([
      [SITE_NAME, `/${locale}`],
      [t("hub.kicker"), `/${locale}/tools`],
    ]),
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: t("hub.metaTitle"),
      itemListElement: TOOLS.map((x, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: t(`${x.key}.name`),
        url: abs(`/${locale}${toolPath(x.key)}`),
      })),
    },
  ];

  return (
    <ToolShell locale={locale} title={t("hub.title")} sub={t("hub.sub")} wide>
      <JsonLd data={ld} />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((x, i) => (
          <li key={x.key} className={cn("min-w-0", i === 0 && "sm:col-span-2")}>
            <Link
              href={toolPath(x.key)}
              className={cn(
                toolCard,
                "flex h-full flex-col overflow-hidden outline-none [transition:scale_160ms_var(--ease-out),box-shadow_200ms_ease] focus-visible:ring-4 focus-visible:ring-ring/25 active:scale-[0.98] [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-(--shadow-float)",
              )}
            >
              <ToolPreview tool={x.key} />
              <div className="flex flex-1 flex-col p-6">
                <span className="text-sm text-muted-foreground">{t(`${x.key}.for`)}</span>
                <h2 className="mt-1 font-heading text-xl font-semibold tracking-[-0.025em] text-balance sm:text-2xl">
                  {t(`${x.key}.name`)}
                </h2>
                <p className="mt-1 text-[15px] text-pretty text-muted-foreground">{t(`${x.key}.short`)}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </ToolShell>
  );
}
