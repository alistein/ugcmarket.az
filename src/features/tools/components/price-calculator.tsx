"use client";

import { ArrowRight01Icon, InformationCircleIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { ENABLED_PRICE_FORMATS, FOLLOWER_BUCKETS } from "@/schemas";
import { usePriceBenchmarks } from "../hooks";
import { Segmented } from "./segmented";
import { toolCard } from "./tool-shell";

type Format = (typeof ENABLED_PRICE_FORMATS)[number];

/** "5K", "100K": short follower marks for the group picker. */
const k = (n: number) => `${n / 1000}K`;

/**
 * Reels price calculator: pick a format and a follower group, see what creators with that many
 * followers ask on UGCMarket (middle half of their prices, and the median). Groups with fewer
 * than 5 prices have no answer (the server leaves them out).
 */
export function PriceCalculator() {
  const t = useTranslations("tools.priceCalculator");
  const locale = useLocale();
  const [format, setFormat] = useState<Format>("reels");
  const [bucket, setBucket] = useState("1");
  const { data, isPending, isError } = usePriceBenchmarks();
  const num = new Intl.NumberFormat(locale === "en" ? "en-US" : "ru-RU");
  const row = data?.find((r) => r.format === format && r.bucket === Number(bucket));

  return (
    <div className="mx-auto max-w-xl">
      <div className={cn(toolCard, "p-5 sm:p-8")}>
        <div className="space-y-5">
          <div className="space-y-2">
            <p className="px-1 text-sm font-medium">{t("format")}</p>
            <Segmented
              label={t("format")}
              value={format}
              onChange={setFormat}
              options={ENABLED_PRICE_FORMATS.map((f) => ({ value: f, label: t(`formats.${f}`) }))}
            />
          </div>
          <div className="space-y-2">
            <p className="px-1 text-sm font-medium">{t("followers")}</p>
            <Segmented
              label={t("followers")}
              value={bucket}
              onChange={setBucket}
              options={FOLLOWER_BUCKETS.map((b, i) => ({
                value: String(i),
                label:
                  b.max === null ? `${k(b.min)}+` : b.min === 0 ? `<${k(b.max)}` : `${k(b.min)}–${k(b.max)}`,
              }))}
            />
          </div>
        </div>

        <div aria-live="polite" className="mt-8 border-t border-border/70 pt-8 text-center">
          {isPending ? (
            <div className="flex flex-col items-center gap-3">
              <Skeleton className="h-14 w-56 rounded-2xl" />
              <Skeleton className="h-4 w-40 rounded-full" />
            </div>
          ) : row ? (
            <>
              <p className="text-sm text-muted-foreground">{t("resultLabel")}</p>
              <p className="mt-2 font-heading text-5xl font-semibold tracking-[-0.04em] tabular-nums sm:text-6xl">
                {t("range", { from: num.format(row.p25), to: num.format(row.p75) })}
              </p>
              <p className="mt-3 text-sm text-muted-foreground tabular-nums">
                {t("median", { price: num.format(row.p50), n: row.n })}
              </p>
            </>
          ) : (
            <p className="flex items-center justify-center gap-2 text-[15px] text-muted-foreground">
              <HugeiconsIcon icon={InformationCircleIcon} strokeWidth={2} className="size-4 shrink-0" />
              {isError ? t("failed") : t("noData")}
            </p>
          )}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Button
          size="lg"
          nativeButton={false}
          render={<Link href={{ pathname: "/signup", query: { role: "brand" } }} />}
        >
          {t("ctaBrand")}
          <HugeiconsIcon icon={ArrowRight01Icon} strokeWidth={2} data-icon="inline-end" />
        </Button>
        <Button
          size="lg"
          variant="outline"
          nativeButton={false}
          render={<Link href={{ pathname: "/signup", query: { role: "creator" } }} />}
        >
          {t("ctaCreator")}
        </Button>
      </div>
    </div>
  );
}
