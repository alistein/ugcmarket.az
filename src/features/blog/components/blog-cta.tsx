import { Camera01Icon, Megaphone01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type Side = "brand" | "creator";

const SIDES = {
  brand: {
    bg: "bg-brand-soft",
    ink: "text-brand-ink",
    icon: Megaphone01Icon,
    chips: ["150 AZN", "Reels × 2"],
    role: "brand",
  },
  creator: {
    bg: "bg-sky",
    ink: "text-sky-ink",
    icon: Camera01Icon,
    chips: ["🎁", "12K"],
    role: "creator",
  },
} as const;

const chip =
  "absolute rounded-full bg-card px-2.5 py-1 text-xs font-medium whitespace-nowrap tabular-nums text-foreground shadow-(--shadow-raised)";

function CtaCard({ side, primary }: { side: Side; primary: boolean }) {
  const t = useTranslations("seo.blog");
  const s = SIDES[side];
  const text =
    side === "brand"
      ? { kicker: t("ctaKicker"), title: t("ctaTitle"), body: t("ctaBody"), button: t("ctaButton") }
      : {
          kicker: t("creatorKicker"),
          title: t("creatorTitle"),
          body: t("creatorBody"),
          button: t("creatorButton"),
        };
  return (
    <div className={cn("relative isolate flex flex-col overflow-hidden rounded-[1.375rem] p-6 sm:p-7", s.bg)}>
      {/* Same dot grid and floating art as the article banners. */}
      <div
        aria-hidden
        className={cn(
          "absolute inset-0 -z-10 [background-image:radial-gradient(currentColor_1px,transparent_1px)] [background-size:16px_16px] opacity-[0.14]",
          s.ink,
        )}
      />
      <div aria-hidden className="relative h-24">
        <div className="absolute top-0 left-0 flex size-16 items-center justify-center rounded-[28%] bg-card shadow-(--shadow-float)">
          <HugeiconsIcon icon={s.icon} strokeWidth={1.6} className={cn("size-8", s.ink)} />
        </div>
        <span className={cn(chip, "top-1 left-20 -rotate-6")}>{s.chips[0]}</span>
        <span className={cn(chip, "top-10 left-28 rotate-3")}>{s.chips[1]}</span>
      </div>
      <p className={cn("text-sm font-medium", s.ink)}>{text.kicker}</p>
      <h2 className="mt-1 text-2xl font-semibold tracking-[-0.025em] text-balance">{text.title}</h2>
      <p className="mt-2 mb-6 text-pretty text-foreground/75">{text.body}</p>
      <Button
        className="mt-auto self-start"
        size="lg"
        variant={primary ? "default" : "outline"}
        nativeButton={false}
        render={<Link href={{ pathname: "/signup", query: { role: s.role } }} />}
      >
        {text.button}
      </Button>
    </div>
  );
}

/**
 * End of an article: one card for brands, one for creators. The article's own audience goes first
 * and gets the coral button (one main action per screen); the other side gets an outline button.
 */
export function BlogCta({ lead }: { lead: Side }) {
  const order: Side[] = lead === "creator" ? ["creator", "brand"] : ["brand", "creator"];
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {order.map((side, i) => (
        <CtaCard key={side} side={side} primary={i === 0} />
      ))}
    </div>
  );
}
