"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { CreatorCard, CreatorCardSkeleton } from "@/features/creators/components/creator-card";
import { useCreatorShowcase } from "@/features/creators/hooks";
import { Link } from "@/i18n/navigation";

/** Fewer approved creators with a photo than this and the section stays hidden. */
const MIN = 3;

/**
 * Landing: "bizimlə işləyən kreatorlar", six approved creators in a 3×2 grid (founders' card
 * reference, 2026-12-03), then "bütün kreatorlar" to brand sign-up (no public directory).
 */
export function CreatorShowcase() {
  const t = useTranslations("landing.creators");
  const q = useCreatorShowcase(6);
  const items = q.data ?? [];
  if (q.isError || (!q.isPending && items.length < MIN)) return null;

  return (
    <section id="creators" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20">
      <div className="mb-12 space-y-4 text-center">
        <span className="inline-flex h-7 items-center rounded-full bg-card px-3 text-xs font-medium text-muted-foreground shadow-(--shadow-soft) ring-1 ring-foreground/[0.05]">
          {t("label")}
        </span>
        <h2 className="font-heading text-4xl leading-[1.05] font-semibold tracking-[-0.035em] sm:text-5xl">
          {t("title")}
        </h2>
      </div>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {q.isPending
          ? Array.from({ length: 6 }, (_, i) => (
              <li key={i}>
                <CreatorCardSkeleton />
              </li>
            ))
          : items.slice(0, 6).map((c) => (
              <li key={c.id} className="min-w-0">
                <CreatorCard creator={c} />
              </li>
            ))}
      </ul>
      <div className="mt-10 flex justify-center">
        <Button
          variant="outline"
          size="lg"
          className="rounded-full px-6"
          nativeButton={false}
          render={<Link href={{ pathname: "/signup", query: { role: "brand" } }} />}
        >
          {t("all")}
        </Button>
      </div>
    </section>
  );
}
