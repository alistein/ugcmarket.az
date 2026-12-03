"use client";

import { Clock01Icon, LockIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useLocale, useTranslations } from "next-intl";
import { NamedAvatar } from "@/components/shared/named-avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { BRAND_CATEGORIES, type GiftType } from "@/schemas";

export type ListingCardData = {
  title: string;
  /** Brand's own category (what the brand does), shown under its name. */
  brand: { name: string; logo_url: string | null; category?: string | null };
  category: string | null | undefined;
  deliverables: { format: string; count: number }[];
  compensation_type: string;
  compensation_value: number | null;
  /** What exactly is given (barter offer, or the gift on top). */
  compensation_details?: string | null;
  /** A product or service on top of the pay; "none" shows nothing. */
  gift_type?: GiftType | null;
  currency: string;
  city: string | null;
  deadline: string | null;
  min_followers: number;
  creators_needed?: number;
  /** Set when the server left the pay out (signed out, or another brand's listing). */
  pay_hidden?: "signed_out" | "brand" | null;
  /** Creator already applied. */
  applied?: boolean;
  /** The viewing brand's own listing. */
  mine?: boolean;
};

const DAY = 86_400_000;

/** Whole days from today (local calendar) to a YYYY-MM-DD deadline. 0 = last day. */
export function daysLeft(deadline: string, now = new Date()) {
  const [y, m, d] = deadline.split("-").map(Number);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((Date.UTC(y, m - 1, d) - today) / DAY);
}

const known = <T extends string>(list: readonly T[], v: string | null | undefined): v is T =>
  !!v && (list as readonly string[]).includes(v);

const hasGift = (g: GiftType | null | undefined): g is "product" | "service" =>
  g === "product" || g === "service";

/**
 * A listing as creators see it on the board. Also the live preview in the create form.
 * Layout from the founders' mockup (2026-12-03): logo + time left, brand · category, title,
 * formats, then the pay row under a hairline. Requirements stay off the card: creators read them
 * when they apply.
 */
/** Squircle corners for the landing card; a squircle reads smaller, so the radius grows with it. */
export const LANDING_CORNERS =
  "rounded-[1.625rem] [corner-shape:squircle] supports-[corner-shape:squircle]:rounded-[2.125rem]";

export function ListingCard({
  data: d,
  className,
  compact = false,
}: {
  data: ListingCardData;
  className?: string;
  /** Smaller type and no pay note on the right: the landing carousel (founders, 2026-12-03). */
  compact?: boolean;
}) {
  const t = useTranslations("campaign.card");
  const tt = useTranslations("taxonomy");

  const left = d.deadline ? daysLeft(d.deadline) : null;
  // The chip always shows time left (founders, 2026-11-26: no "mine" / "applied" marks here).
  const showDeadline = left !== null && left >= 0;

  return (
    <article
      className={cn(
        "flex flex-col rounded-[1.375rem] bg-card p-[1.125rem] shadow-(--shadow-raised) *:shrink-0",
        // Landing only: iOS-style smooth corners, a little rounder (founders, 2026-12-03).
        compact && LANDING_CORNERS,
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2.5">
        <NamedAvatar
          name={d.brand.name || "?"}
          src={d.brand.logo_url}
          className={compact ? "size-10" : "size-11"}
        />
        {showDeadline && (
          <span
            className={cn(
              "flex items-center gap-1.5 rounded-[0.625rem] bg-muted px-2.5 py-1.5 font-medium whitespace-nowrap tabular-nums",
              compact ? "text-xs" : "text-[0.8125rem]",
            )}
          >
            <HugeiconsIcon
              icon={Clock01Icon}
              strokeWidth={2}
              className="size-[0.9375rem] text-muted-foreground"
            />
            {t("daysLeft", { count: left })}
          </span>
        )}
      </div>

      <p className="mt-3 flex min-w-0 items-baseline gap-1.5 whitespace-nowrap">
        <span className={cn("truncate font-semibold tracking-[-0.015em]", compact && "text-sm")}>
          {d.brand.name}
        </span>
        {known(BRAND_CATEGORIES, d.brand.category) && (
          <>
            <span aria-hidden className="text-muted-foreground">
              ·
            </span>
            <span className={cn("truncate text-muted-foreground", compact ? "text-xs" : "text-[0.8125rem]")}>
              {tt(`brandCategories.${d.brand.category}`)}
            </span>
          </>
        )}
      </p>

      <h3
        className={cn(
          "mt-3.5 line-clamp-2 leading-tight font-semibold tracking-[-0.025em] break-words",
          compact ? "text-[1.0625rem]" : "text-xl",
          !d.title && "text-muted-foreground",
        )}
      >
        {d.title || t("noTitle")}
      </h3>

      {d.deliverables.length > 0 && (
        <FormatChips deliverables={d.deliverables} compact={compact} className="mt-3.5" />
      )}

      {/* Grows in a stretched grid cell, so pay rows line up across a row. */}
      <div className="min-h-4 flex-1" />
      <PayRow data={d} compact={compact} />
    </article>
  );
}

/** Content formats as grey pills (board card and listing page). */
export function FormatChips({
  deliverables,
  className,
  compact = false,
}: {
  deliverables: { format: string; count: number }[];
  className?: string;
  compact?: boolean;
}) {
  const tt = useTranslations("taxonomy");
  return (
    <ul className={cn("flex flex-wrap gap-2", className)}>
      {deliverables.map((x) => (
        <li
          key={x.format}
          className={cn(
            "flex items-center gap-1 rounded-full bg-muted font-medium",
            compact ? "h-7 px-3 text-xs" : "h-8 px-3.5 text-sm",
          )}
        >
          {tt(`formats.${x.format}` as never)}
          {x.count > 1 && <span className="text-muted-foreground tabular-nums">× {x.count}</span>}
        </li>
      ))}
    </ul>
  );
}

/**
 * The pay is the card's anchor: the figure in coral with any gift under it, and what exactly is
 * given on the right, under a hairline.
 */
function PayRow({ data: d, compact = false }: { data: ListingCardData; compact?: boolean }) {
  const t = useTranslations("campaign.card");
  const tt = useTranslations("taxonomy");
  const locale = useLocale();
  const amount = d.compensation_type === "money" && !d.pay_hidden && d.compensation_value;
  const value = amount
    ? `${formatAmount(d.compensation_value as number, locale)} ${d.currency}`
    : tt(`compensation.${d.compensation_type}` as never);
  const details = !d.pay_hidden && d.compensation_details?.trim();

  return (
    <div className="border-t border-border pt-3.5">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0 shrink-0">
          <p
            className={cn(
              "truncate leading-[1.1] font-semibold tracking-[-0.035em] text-primary tabular-nums",
              compact ? "text-[1.375rem]" : "text-[1.75rem]",
            )}
          >
            {value}
          </p>
          {hasGift(d.gift_type) && (
            <p className={cn("mt-1 text-muted-foreground", compact ? "text-xs" : "text-[0.8125rem]")}>
              {t(`gift.${d.gift_type}`)}
            </p>
          )}
        </div>
        {compact ? null : d.pay_hidden ? (
          <p className="flex min-w-0 items-center gap-1.5 text-right text-[0.8125rem] text-muted-foreground">
            <HugeiconsIcon icon={LockIcon} strokeWidth={2} className="size-3.5 shrink-0" />
            <span className="line-clamp-2">
              {d.pay_hidden === "brand" ? t("payCreators") : t("payLogin")}
            </span>
          </p>
        ) : (
          details && (
            <p className="line-clamp-2 max-w-[11rem] min-w-0 text-right text-[0.8125rem] leading-[1.4] break-words text-muted-foreground">
              {details}
            </p>
          )
        )}
      </div>
    </div>
  );
}

/**
 * The pay is what creators scan for first, so it is the card's big figure: the amount for paid
 * listings (plus any product/service on top), the word plus what's offered for barter or bid
 * (with the bid ceiling, if any). Unpaid and "amount not set yet" stay quiet.
 */
export function formatAmount(value: number, locale: string) {
  // az/ru group with a space ("1 200"); browsers often lack az number data and fall back to
  // English commas, so az borrows ru formatting.
  return new Intl.NumberFormat(locale === "en" ? "en" : "ru", { maximumFractionDigits: 2 }).format(value);
}

export function Pay({
  data: d,
}: {
  data: Pick<
    ListingCardData,
    "compensation_type" | "compensation_value" | "compensation_details" | "gift_type" | "currency"
  >;
}) {
  const tt = useTranslations("taxonomy");
  const t = useTranslations("campaign.card");
  const locale = useLocale();
  const big = "text-3xl font-semibold tracking-[-0.035em]";
  const gift = hasGift(d.gift_type) && (
    <p className="mt-0.5 text-sm font-medium text-primary">{t(`gift.${d.gift_type}`)}</p>
  );

  if (d.compensation_type === "money" && d.compensation_value) {
    const amount = formatAmount(d.compensation_value, locale);
    return (
      <div className="mt-3">
        <p className={cn("tabular-nums", big)}>
          {amount}
          <span className="ml-1.5 text-base font-medium tracking-normal text-muted-foreground">
            {d.currency}
          </span>
        </p>
        {gift}
        {d.compensation_details && (
          <p className="mt-0.5 line-clamp-2 text-sm text-pretty text-muted-foreground">
            {d.compensation_details}
          </p>
        )}
      </div>
    );
  }
  const label = tt(`compensation.${d.compensation_type}` as never);
  if (d.compensation_type === "bid")
    return (
      <div className="mt-3">
        <p className={big}>{label}</p>
        {gift}
        {d.compensation_details && (
          <p className="mt-0.5 line-clamp-2 text-sm text-pretty text-muted-foreground">
            {d.compensation_details}
          </p>
        )}
      </div>
    );
  if (d.compensation_type === "barter")
    return (
      <div className="mt-3">
        <p className={big}>{label}</p>
        {gift}
        {d.compensation_details && (
          <p className="mt-0.5 line-clamp-2 text-sm text-pretty text-muted-foreground">
            {d.compensation_details}
          </p>
        )}
      </div>
    );
  return <p className={cn("mt-3 text-muted-foreground", big)}>{label}</p>;
}

/**
 * What kind of deal it is, readable before the pay: payment type (paid, bid, barter, unpaid).
 * Shown even when pay is hidden.
 */
export function TypeBadges({
  data: d,
  className,
}: {
  data: Pick<ListingCardData, "compensation_type">;
  className?: string;
}) {
  const tt = useTranslations("taxonomy");
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      <Badge variant="mint">{tt(`compensation.${d.compensation_type}` as never)}</Badge>
    </div>
  );
}
