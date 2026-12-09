import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/shared/json-ld";
import { DocTemplate } from "@/features/tools/components/doc-template";
import { faqLd, ToolFaq } from "@/features/tools/components/tool-faq";
import { ToolShell } from "@/features/tools/components/tool-shell";
import { toLocale } from "@/i18n/routing";
import { toolFaq, toolLd, toolMetadata } from "../meta";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/tools/ugc-brief">): Promise<Metadata> {
  return toolMetadata(toLocale((await params).locale), "brief");
}

/** Fill-in template (ugc-brief): fields, live document, copy and print. */
export default async function Page({ params }: PageProps<"/[locale]/tools/ugc-brief">) {
  const locale = toLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "tools.brief" });
  const faq = await toolFaq(locale, "brief", 2);
  return (
    <ToolShell locale={locale} tool="brief" title={t("title")} sub={t("sub")} wide>
      <JsonLd data={[...(await toolLd(locale, "brief")), faqLd(faq)]} />
      <DocTemplate kind="brief" />
      <ToolFaq title={t("faqTitle")} items={faq} />
    </ToolShell>
  );
}
