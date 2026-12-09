import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/shared/json-ld";
import { MediaKitMaker } from "@/features/tools/components/media-kit-maker";
import { faqLd, ToolFaq } from "@/features/tools/components/tool-faq";
import { ToolShell } from "@/features/tools/components/tool-shell";
import { toLocale } from "@/i18n/routing";
import { toolFaq, toolLd, toolMetadata } from "../meta";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/tools/media-kit">): Promise<Metadata> {
  return toolMetadata(toLocale((await params).locale), "mediaKit");
}

/** Media kit maker: a one-page PNG a creator sends to brands. */
export default async function Page({ params }: PageProps<"/[locale]/tools/media-kit">) {
  const locale = toLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "tools.mediaKit" });
  const faq = await toolFaq(locale, "mediaKit", 2);
  return (
    <ToolShell locale={locale} tool="mediaKit" title={t("title")} sub={t("sub")} wide>
      <JsonLd data={[...(await toolLd(locale, "mediaKit")), faqLd(faq)]} />
      <MediaKitMaker />
      <ToolFaq title={t("faqTitle")} items={faq} />
    </ToolShell>
  );
}
