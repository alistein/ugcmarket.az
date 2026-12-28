"use client";

import { EyeIcon } from "@solar-icons/react/linear/eye";
import { HeartIcon } from "@solar-icons/react/linear/heart";
import { VideoFramePlayVerticalIcon } from "@solar-icons/react/linear/video-frame-play-vertical";
import { useLocale, useTranslations } from "next-intl";
import { useT } from "@/components/dashboard/i18n";
import {
  type CreatorPublic,
  portfolioSummary,
  postCover,
  postNumbers,
  postOwner,
  splitPortfolio,
} from "@/features/creators/hooks";
import { cn } from "@/lib/utils";

/**
 * The creator's portfolio inside the applicant sheet (founders, 2026-12-18): the four numbers of the
 * public profile in one row and the Reels as covers with their views; a cover opens the post on
 * Instagram. The first number is the median of the Reels, named "Reels üzrə orta" here because the
 * sheet also shows the account's own average views. Posts on other accounts (work for other brands) come
 * after them under "Əməkdaşlıqlar", with the account's name in place of views (founders, 2026-12-28).
 * Renders nothing without portfolio items.
 */
export function ApplicantPortfolio({
  creator: c,
}: {
  creator: Pick<CreatorPublic, "creator_socials" | "portfolio_items">;
}) {
  const { t } = useT();
  const ts = useTranslations("creator.portfolio.summary");
  const tc = useTranslations("creator.portfolio");
  const locale = useLocale();
  if (c.portfolio_items.length === 0) return null;

  const compact = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
  const s = portfolioSummary(c);
  const stats = s && [
    { label: t("applications.reelsViews"), value: compact.format(s.medianViews) },
    { label: ts("er"), value: s.er != null ? `${s.er.toFixed(1)}%` : "–" },
    { label: ts("totalViews"), value: compact.format(s.totalViews) },
    { label: ts("bestViews"), value: compact.format(s.bestViews) },
  ];
  const items = [...c.portfolio_items].sort((a, b) => a.position - b.position);
  const { own, collabs } = splitPortfolio({ ...c, portfolio_items: items });

  return (
    <div className="flex flex-col gap-4">
      {stats && (
        <dl className="m-0 grid grid-cols-4 gap-3 max-md:grid-cols-2">
          {stats.map((x) => (
            <div key={x.label} className="flex min-w-0 flex-col justify-between gap-0.5">
              <dt className="text-xs leading-tight [overflow-wrap:anywhere] text-muted-foreground">
                {x.label}
              </dt>
              <dd className="m-0 text-lg font-semibold tracking-[-0.02em] tabular-nums">{x.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {own.length > 0 && <Covers creator={c} items={own} />}
      {collabs.length > 0 && (
        <div className="flex flex-col gap-2.5">
          <h4 className="m-0 text-xs font-medium text-muted-foreground">{tc("collabs")}</h4>
          <Covers creator={c} items={collabs} />
        </div>
      )}
    </div>
  );
}

/** Covers wrap on desktop; phones scroll them sideways to the card's edges. */
function Covers({
  creator: c,
  items,
}: {
  creator: Pick<CreatorPublic, "creator_socials">;
  items: CreatorPublic["portfolio_items"];
}) {
  const tp = useTranslations("creator.public");
  const locale = useLocale();
  const compact = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
  return (
    <ul className="m-0 flex list-none flex-wrap gap-2.5 p-0 max-md:-mx-4 max-md:[scrollbar-width:none] max-md:flex-nowrap max-md:overflow-x-auto max-md:px-4">
      {items.map((item) => {
        const cover = postCover(item);
        const numbers = postNumbers(c, item);
        const owner = postOwner(c, item);
        // Photos and carousels have no views: their likes instead.
        const views = numbers?.views;
        const count = views ?? numbers?.likes;
        const CountIcon = views != null ? EyeIcon : HeartIcon;
        return (
          <li key={item.id} className="shrink-0">
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={item.title ?? tp("portfolio")}
              className="relative flex aspect-[3/4] w-[112px] press items-end overflow-hidden rounded-[14px] bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:w-24"
            >
              {cover ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element -- our own storage URL, small cover */}
                  <img
                    src={cover}
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 size-full object-cover"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 bg-linear-to-t from-black/70 via-transparent to-transparent"
                  />
                </>
              ) : (
                <VideoFramePlayVerticalIcon
                  aria-hidden="true"
                  className="absolute top-1/2 left-1/2 size-6 -translate-1/2 text-muted-foreground"
                />
              )}
              {owner && (
                <span
                  className={cn(
                    "relative min-w-0 truncate px-2 pb-2 text-xs font-medium",
                    cover ? "text-white" : "text-muted-foreground",
                  )}
                >
                  @{owner}
                </span>
              )}
              {count != null && (
                <span
                  className={cn(
                    "relative flex items-center gap-1 px-2 pb-2 text-xs font-medium tabular-nums",
                    cover ? "text-white" : "text-muted-foreground",
                  )}
                >
                  <CountIcon aria-hidden="true" className="size-3.5 shrink-0" />
                  {compact.format(count)}
                </span>
              )}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
