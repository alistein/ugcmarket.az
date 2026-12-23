"use client";

import { InfoCircleIcon } from "@solar-icons/react/linear/info-circle";
import { SquareArrowRightUpIcon } from "@solar-icons/react/linear/square-arrow-right-up";
import { VideoFramePlayVerticalIcon } from "@solar-icons/react/linear/video-frame-play-vertical";
import { formatDate, formatDateTime, formatNumber } from "@/components/dashboard/format";
import { useT } from "@/components/dashboard/i18n";
import type { ApplicationPost } from "@/schemas";

/** How fresh the numbers are (founders, 2026-12-23): weekly for now, the post itself has the latest. Once per list. */
export function VideoStatsNote() {
  const { t } = useT();
  return (
    <p className="m-0 flex items-start gap-2 text-[13px] text-pretty text-muted-foreground">
      <InfoCircleIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      {t("applications.video.statsWeekly")}
    </p>
  );
}

/**
 * The video an accepted creator shared (spec "Collaboration video"): the Reel's cover, which opens it on
 * Instagram, its views, likes and comments, when the link was added and when the numbers were read.
 * The numbers come from Instagram on their own schedule, so each one shows a dash until it is known.
 * Same cover look as the portfolio (`ApplicantPortfolio`). Phones: the numbers stack as label and value rows.
 */
export function ApplicantVideo({ post }: { post: ApplicationPost }) {
  const { t, lang } = useT();
  const numbers = [
    // Photos and carousels have no views.
    ...(post.views == null && post.likes != null
      ? []
      : [{ key: "views", label: t("applications.video.views"), value: post.views }]),
    { key: "likes", label: t("applications.video.likes"), value: post.likes },
    { key: "comments", label: t("applications.video.comments"), value: post.comments },
  ];
  return (
    <div className="flex gap-4">
      <a
        href={post.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t("applications.video.open")}
        className="relative flex aspect-[3/4] w-[112px] shrink-0 press overflow-hidden rounded-[14px] bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:w-24"
      >
        {post.thumbnail_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- the Reel's cover, small, any host
          <img
            src={post.thumbnail_url}
            alt=""
            loading="lazy"
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <VideoFramePlayVerticalIcon
            aria-hidden="true"
            className="absolute top-1/2 left-1/2 size-6 -translate-1/2 text-muted-foreground"
          />
        )}
      </a>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <dl className="m-0 grid grid-cols-3 gap-3 max-md:grid-cols-1 max-md:gap-1">
          {numbers.map((n) => (
            <div
              key={n.key}
              className="flex min-w-0 flex-col gap-0.5 max-md:flex-row max-md:items-baseline max-md:justify-between max-md:gap-2"
            >
              <dt className="text-xs leading-tight [overflow-wrap:anywhere] text-muted-foreground">
                {n.label}
              </dt>
              <dd className="m-0 text-lg font-semibold tracking-[-0.02em] tabular-nums max-md:text-base">
                {formatNumber(n.value)}
              </dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-col gap-0.5 text-[13px] text-muted-foreground">
          <span>
            {t("applications.video.added")}:{" "}
            <span className="font-medium text-foreground tabular-nums">
              {formatDate(post.created_at, lang)}
            </span>
          </span>
          {post.stats_at && (
            <span>
              {t("applications.video.statsAt")}:{" "}
              <span className="font-medium text-foreground tabular-nums">
                {formatDateTime(post.stats_at, lang)}
              </span>
            </span>
          )}
        </div>
        <a
          href={post.url}
          target="_blank"
          rel="noopener noreferrer"
          className="-my-2 inline-flex min-h-9 items-center gap-1.5 self-start font-medium hover:underline max-md:min-h-11"
        >
          {t("applications.video.open")}
          <SquareArrowRightUpIcon aria-hidden="true" className="size-4" />
        </a>
      </div>
    </div>
  );
}
