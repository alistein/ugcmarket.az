import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/shared/json-ld";
import { PriceCalculator } from "@/features/tools/components/price-calculator";
import { faqLd, ToolFaq } from "@/features/tools/components/tool-faq";
import { ToolShell } from "@/features/tools/components/tool-shell";
import { toLocale } from "@/i18n/routing";
import { toolFaq, toolLd, toolMetadata } from "../meta";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/tools/price-calculator">): Promise<Metadata> {
  return toolMetadata(toLocale((await params).locale), "priceCalculator");
}

/** Reels price calculator: what creators on UGCMarket ask, by format and followers. */
export default async function Page({ params }: PageProps<"/[locale]/tools/price-calculator">) {
  const locale = toLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "tools.priceCalculator" });
  const faq = await toolFaq(locale, "priceCalculator", 3);
  return (
    <ToolShell locale={locale} tool="priceCalculator" title={t("title")} sub={t("sub")}>
      <JsonLd data={[...(await toolLd(locale, "priceCalculator")), faqLd(faq)]} />
      <PriceCalculator />
      <ToolFaq title={t("faqTitle")} items={faq} />
    </ToolShell>
  );
}
