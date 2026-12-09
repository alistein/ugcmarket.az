import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/shared/json-ld";
import { SizeGuide, type SizeItem } from "@/features/tools/components/size-guide";
import { faqLd, ToolFaq } from "@/features/tools/components/tool-faq";
import { ToolShell } from "@/features/tools/components/tool-shell";
import { toLocale } from "@/i18n/routing";
import { toolFaq, toolLd, toolMetadata } from "../meta";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/tools/instagram-sizes">): Promise<Metadata> {
  return toolMetadata(toLocale((await params).locale), "sizes");
}

/** The formats, in pixels. Text lives in messages `tools.sizes.items.<key>`. */
const FORMATS = [
  { key: "reels", size: "1080 × 1920", ratio: "9:16", w: 9, h: 16, safe: { top: 14, bottom: 35 }, notes: 3 },
  {
    key: "stories",
    size: "1080 × 1920",
    ratio: "9:16",
    w: 9,
    h: 16,
    safe: { top: 14, bottom: 14 },
    notes: 2,
  },
  { key: "portrait", size: "1080 × 1350", ratio: "4:5", w: 4, h: 5, notes: 2 },
  { key: "square", size: "1080 × 1080", ratio: "1:1", w: 1, h: 1, notes: 1 },
  { key: "landscape", size: "1080 × 566", ratio: "1.91:1", w: 1.91, h: 1, notes: 1 },
  { key: "profile", size: "320 × 320", ratio: "1:1", w: 1, h: 1, notes: 1 },
] as const;

/** Instagram sizes guide: static, fully server-rendered. */
export default async function Page({ params }: PageProps<"/[locale]/tools/instagram-sizes">) {
  const locale = toLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "tools.sizes" });
  const faq = await toolFaq(locale, "sizes", 2);
  const items: SizeItem[] = FORMATS.map((f) => ({
    key: f.key,
    name: t(`items.${f.key}.name`),
    size: f.size,
    ratio: f.ratio,
    w: f.w,
    h: f.h,
    safe: "safe" in f ? f.safe : undefined,
    notes: Array.from({ length: f.notes }, (_, i) =>
      t(`items.${f.key}.n${i + 1}` as `items.${typeof f.key}.n1`),
    ),
  }));
  return (
    <ToolShell locale={locale} tool="sizes" title={t("title")} sub={t("sub")}>
      <JsonLd data={[...(await toolLd(locale, "sizes")), faqLd(faq)]} />
      <SizeGuide items={items} />
      <ToolFaq title={t("faqTitle")} items={faq} />
    </ToolShell>
  );
}
