"use client";

import type { IconProps } from "@solar-icons/react/lib/types";
import { CheckCircleIcon } from "@solar-icons/react/linear/check-circle";
import { ClockCircleIcon } from "@solar-icons/react/linear/clock-circle";
import { CloseCircleIcon } from "@solar-icons/react/linear/close-circle";
import { InboxLineIcon } from "@solar-icons/react/linear/inbox-line";
import { UsersGroupRoundedIcon } from "@solar-icons/react/linear/users-group-rounded";
import { VideoFramePlayVerticalIcon } from "@solar-icons/react/linear/video-frame-play-vertical";
import type { ComponentType, ReactNode } from "react";
import { Card } from "@/components/dashboard/card";
import { formatAge } from "@/components/dashboard/format";
import { useT } from "@/components/dashboard/i18n";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { type FeedItem, useBrandFeed, useMarkFeedRead } from "@/features/brands/notification-hooks";
import { Link } from "@/i18n/navigation";
import type { BrandFeedKind } from "@/schemas";

/**
 * "Bildirişlər" (wiki decisions/brand-dashboard, "Notifications"): what happened in the brand, newest
 * first, for the signed-in member. Each row opens the thing it is about and marks itself read.
 * Polled every minute, like the inbox: no animation on refetch.
 */
export function NotificationsPage() {
  const { t } = useT();
  const feed = useBrandFeed();
  const markRead = useMarkFeedRead();
  const unread = feed.data?.unread ?? 0;

  return (
    <>
      <PageHeader title={t("nav.notifications")} count={feed.data ? unread || null : null}>
        {unread > 0 && (
          <Button
            variant="outline"
            size="dash"
            className="max-md:w-full"
            onClick={() => markRead.mutate(undefined)}
          >
            {t("notifications.markAll")}
          </Button>
        )}
      </PageHeader>

      <Card padding="none" className="overflow-hidden">
        {feed.isError ? (
          <p role="alert" className="m-0 px-6 py-5 text-muted-foreground max-md:px-4">
            {t("common.loadFailed")}
          </p>
        ) : !feed.data ? (
          <ul aria-busy className="m-0 list-none p-0">
            {[0, 1, 2, 3].map((i) => (
              <li key={i} className={`${ROW} ${FEED_LI}`}>
                <Skeleton className="size-9 shrink-0 rounded-full" />
                <Skeleton className="h-4 w-2/3 rounded-full" />
              </li>
            ))}
          </ul>
        ) : feed.data.items.length === 0 ? (
          <p className="m-0 content-in px-6 py-5 text-muted-foreground max-md:px-4">
            {t("notifications.empty")}
          </p>
        ) : (
          <ul className="m-0 content-in list-none p-0">
            {feed.data.items.map((n) => (
              <li key={n.id} className={FEED_LI}>
                <FeedRow item={n} onOpen={() => !n.read_at && markRead.mutate([n.id])} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

const ROW = "flex min-h-16 items-center gap-3 px-6 py-3 max-md:px-4";
/** Hairline between rows, not above the first. */
export const FEED_LI = "[&+&]:shadow-[inset_0_1px_0_var(--border)]";

type Look = { icon: ComponentType<IconProps>; tone: string };
export const LOOK: Record<BrandFeedKind, Look> = {
  new_application: { icon: InboxLineIcon, tone: "bg-sky text-sky-ink" },
  post_submitted: { icon: VideoFramePlayVerticalIcon, tone: "bg-brand text-brand-ink" },
  team_joined: { icon: UsersGroupRoundedIcon, tone: "bg-sun text-sun-ink" },
  deadline_soon: { icon: ClockCircleIcon, tone: "bg-sun text-sun-ink" },
  listing_approved: { icon: CheckCircleIcon, tone: "bg-mint text-mint-ink" },
  listing_rejected: { icon: CloseCircleIcon, tone: "bg-rose text-rose-ink" },
  brand_approved: { icon: CheckCircleIcon, tone: "bg-mint text-mint-ink" },
  brand_rejected: { icon: CloseCircleIcon, tone: "bg-rose text-rose-ink" },
};

/** Where a notification leads, inside the dashboard. */
export function hrefFor(n: FeedItem): string {
  switch (n.kind) {
    case "new_application":
    case "post_submitted":
      return n.application_id ? `/brand/applications?open=${n.application_id}` : "/brand/applications";
    case "team_joined":
      return "/brand/team";
    case "brand_approved":
    case "brand_rejected":
      return "/brand/profile";
    default:
      return n.campaign_id ? `/brand/campaigns?open=${n.campaign_id}` : "/brand/campaigns";
  }
}

export function FeedRow({ item, onOpen }: { item: FeedItem; onOpen: () => void }) {
  const { t, lang } = useT();
  const { icon: Icon, tone } = LOOK[item.kind];
  const unread = !item.read_at;
  const values = {
    name:
      item.data.name ||
      t(item.kind === "team_joined" ? "notifications.someMember" : "notifications.someCreator"),
    title: item.data.title ?? "",
    b: (chunks: ReactNode) => <span className="font-semibold">{chunks}</span>,
  };

  return (
    <Link
      href={hrefFor(item)}
      onClick={onOpen}
      className={`${ROW} -outline-offset-2 transition-colors hover:bg-muted/60 focus-visible:bg-muted/60`}
    >
      <span className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full ${tone}`}>
        <Icon className="size-5" />
      </span>
      <span className={`min-w-0 flex-1 [overflow-wrap:anywhere] ${unread ? "" : "text-muted-foreground"}`}>
        {t.rich(`notifications.kind.${item.kind}`, values)}
      </span>
      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
        {formatAge(item.created_at, lang)}
      </span>
      <span
        aria-label={unread ? t("notifications.unread") : undefined}
        className={`size-2 shrink-0 rounded-full ${unread ? "bg-destructive" : "bg-transparent"}`}
      />
    </Link>
  );
}
