import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

export type FaqItem = { q: string; a: string };

/** schema.org FAQPage for the same questions the page shows. */
export const faqLd = (items: FaqItem[]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: items.map((i) => ({
    "@type": "Question",
    name: i.q,
    acceptedAnswer: { "@type": "Answer", text: i.a },
  })),
});

/** The landing's FAQ look: soft cards that open in place. Server-rendered, so bots read the answers. */
export function ToolFaq({ title, items }: { title: string; items: FaqItem[] }) {
  return (
    <section className="mx-auto mt-24 max-w-2xl print:hidden">
      <h2 className="mb-8 text-center font-heading text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">
        {title}
      </h2>
      <div className="space-y-2.5">
        {items.map((i) => (
          <details
            key={i.q}
            className="group rounded-3xl bg-card shadow-(--shadow-soft) ring-1 ring-foreground/[0.04] dark:ring-white/[0.07]"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-3xl px-6 py-4 text-[15px] font-medium transition-[background-color] duration-100 ease-(--ease-out) active:bg-muted/60 [&::-webkit-details-marker]:hidden">
              {i.q}
              <HugeiconsIcon
                icon={Add01Icon}
                strokeWidth={2}
                className="size-4 shrink-0 text-muted-foreground transition-[rotate] duration-200 ease-out group-open:rotate-45"
              />
            </summary>
            <p className="px-6 pb-5 text-[15px] leading-relaxed text-muted-foreground">{i.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
