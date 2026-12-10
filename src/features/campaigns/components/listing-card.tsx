"use client";

import type * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { NamedAvatar } from "@/components/shared/named-avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { BRAND_CATEGORIES, type GiftType } from "@/schemas";

export type ListingCardData = {
  title: string;
  /** Start of the description: two lines on the landing card. */
  description?: string | null;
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
  /** Barter: the offer's money value found in the brand's text, shown in the gift line. */
  barter_value?: number | null;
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
 * Squircle corners for listing cards, the same as the creator cards (founders, 2026-12-04),
 * a little tighter on phones; a squircle reads smaller, so the radius grows with it.
 */
export const LISTING_CORNERS =
  "[corner-shape:squircle] rounded-[2.25rem] supports-[corner-shape:squircle]:rounded-[3rem] sm:rounded-[2.75rem] sm:supports-[corner-shape:squircle]:rounded-[3.5rem]";
/** The white panel sits 4px inside the card, so its radius is the outer one minus 4px. */
const LISTING_INNER =
  "[corner-shape:squircle] rounded-[2rem] supports-[corner-shape:squircle]:rounded-[2.75rem] sm:rounded-[2.5rem] sm:supports-[corner-shape:squircle]:rounded-[3.25rem]";

/**
 * A listing as creators see it: the board, the landing carousel and the live preview in the
 * create form. Layout after the founders' reference (2026-12-04): a white panel (brand, formats,
 * title, two lines of the description) on a grey card, with the pay and time left on the grey
 * below. No apply button: the whole card is the link. Requirements stay off the card.
 */
export function ListingCard({
  data: d,
  className,
  header,
  aside,
}: {
  data: ListingCardData;
  className?: string;
  /** Replaces the brand row (the brand's own listings show their status there). */
  header?: React.ReactNode;
  /** Replaces the days-left pill at the bottom right. */
  aside?: React.ReactNode;
}) {
  const t = useTranslations("campaign.card");
  const tt = useTranslations("taxonomy");
  const locale = useLocale();
  const left = d.deadline ? daysLeft(d.deadline) : null;
  const amount = d.compensation_type === "money" && !d.pay_hidden && d.compensation_value;
  // "bid" gets a one-word label here: the long one overflows next to the days-left pill.
  const value = amount
    ? formatAmount(d.compensation_value as number, locale)
    : d.compensation_type === "bid"
      ? t("bid")
      : tt(`compensation.${d.compensation_type}` as never);

  return (
    <article
      className={cn("flex flex-col bg-muted p-1 shadow-(--shadow-raised)", LISTING_CORNERS, className)}
    >
      <div className={cn("flex flex-1 flex-col bg-card px-5 pt-5 pb-6", LISTING_INNER)}>
        {header ?? (
          <div className="flex min-w-0 items-center gap-3">
            <NamedAvatar name={d.brand.name || "?"} src={d.brand.logo_url} className="size-12" />
            <div className="min-w-0">
              <p className="truncate text-base leading-tight font-medium tracking-[-0.015em]">
                {d.brand.name}
              </p>
              {known(BRAND_CATEGORIES, d.brand.category) && (
                <p className="mt-0.5 truncate text-sm text-muted-foreground">
                  {tt(`brandCategories.${d.brand.category}`)}
                </p>
              )}
            </div>
          </div>
        )}

        {d.deliverables.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-1.5">
            {d.deliverables.map((x) => (
              <li
                key={x.format}
                className="flex h-8 items-center gap-1 rounded-full bg-muted px-3.5 text-sm text-muted-foreground"
              >
                {tt(`formats.${x.format}` as never)}
                {x.count > 1 && <span className="tabular-nums">× {x.count}</span>}
              </li>
            ))}
          </ul>
        )}

        <h3
          className={cn(
            "mt-4 line-clamp-2 text-lg leading-snug font-semibold tracking-[-0.025em] break-words",
            !d.title && "text-muted-foreground",
          )}
        >
          {d.title || t("noTitle")}
        </h3>
        {d.description && (
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed break-words text-muted-foreground">
            {d.description}
          </p>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-3">
        <div className="min-w-0">
          <p className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-2xl leading-none font-semibold tracking-[-0.035em] tabular-nums">
              {value}
            </span>
            {amount && <span className="text-sm font-medium text-muted-foreground">{d.currency}</span>}
          </p>
          {hasGift(d.gift_type) && (
            <p className="mt-1 truncate text-xs text-muted-foreground">
              {/* Barter with a value in the text: "+100 AZN məhsul hədiyyə" (founders, 2026-12-10). */}
              {d.compensation_type === "barter" && d.barter_value
                ? t(`giftValue.${d.gift_type}`, {
                    amount: formatAmount(d.barter_value, locale),
                    currency: d.currency,
                  })
                : t(`gift.${d.gift_type}`)}
            </p>
          )}
        </div>
        {aside !== undefined
          ? aside
          : left !== null &&
            left >= 0 && (
              <span className="flex h-9 shrink-0 items-center rounded-full bg-card px-3.5 text-sm font-medium whitespace-nowrap text-primary tabular-nums shadow-(--shadow-soft)">
                {t("daysLeft", { count: left })}
              </span>
            )}
      </div>
    </article>
  );
}

/** ListingCard placeholder, piece for piece (wrap a list of them in LoadingState). */
export function ListingCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col bg-muted p-1 shadow-(--shadow-raised)", LISTING_CORNERS, className)}>
      <div className={cn("flex-1 bg-card px-5 pt-5 pb-6", LISTING_INNER)}>
        <div className="flex items-center gap-3">
          <Skeleton className="size-12 rounded-full" />
          <div className="grid flex-1 gap-1.5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3.5 w-20" />
          </div>
        </div>
        <div className="mt-4 flex gap-1.5">
          <Skeleton className="h-8 w-20 rounded-full" />
          <Skeleton className="h-8 w-24 rounded-full" />
        </div>
        <Skeleton className="mt-4 h-5 w-4/5" />
        <Skeleton className="mt-3 h-3.5 w-full" />
        <Skeleton className="mt-2 h-3.5 w-3/5" />
      </div>
      <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-3">
        <Skeleton className="h-7 w-24" />
        <Skeleton className="h-9 w-28 rounded-full" />
      </div>
    </div>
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
