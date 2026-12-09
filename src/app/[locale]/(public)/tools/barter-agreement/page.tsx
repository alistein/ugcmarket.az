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
}: PageProps<"/[locale]/tools/barter-agreement">): Promise<Metadata> {
  return toolMetadata(toLocale((await params).locale), "agreement");
}

/** Fill-in template (barter-agreement): fields, live document, copy and print. */
export default async function Page({ params }: PageProps<"/[locale]/tools/barter-agreement">) {
  const locale = toLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "tools.agreement" });
  const faq = await toolFaq(locale, "agreement", 2);
  return (
    <ToolShell locale={locale} tool="agreement" title={t("title")} sub={t("sub")} wide>
      <JsonLd data={[...(await toolLd(locale, "agreement")), faqLd(faq)]} />
      <DocTemplate kind="agreement" />
      <ToolFaq title={t("faqTitle")} items={faq} />
    </ToolShell>
  );
}
