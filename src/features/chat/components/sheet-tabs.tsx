"use client";

import { Tabs } from "@base-ui/react/tabs";
import { ChatRoundLineIcon } from "@solar-icons/react/linear/chat-round-line";
import { UserRoundedIcon } from "@solar-icons/react/linear/user-rounded";
import { VideoFramePlayVerticalIcon } from "@solar-icons/react/linear/video-frame-play-vertical";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { UnreadBadge } from "./unread-badge";

const TAB =
  "inline-flex h-9 touch-manipulation items-center justify-center gap-1.5 rounded-full px-4 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none select-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-active:bg-primary data-active:text-primary-foreground data-active:hover:text-primary-foreground max-lg:gap-1 max-lg:px-2 max-md:h-11";
const ICON = "size-[18px] shrink-0 max-lg:size-4 max-[379px]:hidden";

export type SheetTab = "application" | "chat" | "videos";

/**
 * The applicant sheet's tabs: the application, its chat and the creator's video (founders, 2026-12-22).
 * An outlined bar with the open tab in coral (founders: an exception to "coral is the one main action").
 * Switches at once, like every tab in the dashboard. With the chat open it fills the height it is given,
 * so the message field stays at the bottom.
 */
export function SheetTabs({
  tab,
  onChange,
  unread,
  thread,
  videos,
  videoCount,
  children,
  className,
}: {
  tab: SheetTab;
  onChange: (tab: SheetTab) => void;
  unread: number;
  thread: ReactNode;
  videos: ReactNode;
  videoCount: number;
  /** The application's tab. */
  children: ReactNode;
  className?: string;
}) {
  const t = useTranslations("chat");
  return (
    <Tabs.Root
      value={tab}
      onValueChange={(v) => onChange(v as SheetTab)}
      className={cn("flex flex-col", tab === "chat" && "min-h-0 flex-1", className)}
    >
      <div className="shrink-0 max-lg:-m-1 max-lg:[scrollbar-width:none] max-lg:overflow-x-auto max-lg:p-1 md:px-6 md:py-4 md:max-lg:m-0 md:max-lg:px-4 md:max-lg:py-4">
        <Tabs.List className="flex w-fit gap-1 rounded-full bg-card p-1 shadow-control">
          <Tabs.Tab value="application" className={TAB}>
            <UserRoundedIcon aria-hidden="true" className={ICON} />
            {t("tabAbout")}
          </Tabs.Tab>
          <Tabs.Tab value="chat" className={TAB}>
            <ChatRoundLineIcon aria-hidden="true" className={ICON} />
            {t("title")}
            <UnreadBadge count={unread} />
          </Tabs.Tab>
          <Tabs.Tab value="videos" className={TAB}>
            <VideoFramePlayVerticalIcon aria-hidden="true" className={ICON} />
            {/* Three tabs share a phone's width: the short name there. */}
            <span className="lg:hidden">{t("tabVideosShort")}</span>
            <span className="max-lg:hidden">{t("tabVideos")}</span>
            {videoCount > 0 && <span className="tabular-nums">{videoCount}</span>}
          </Tabs.Tab>
        </Tabs.List>
      </div>
      <Tabs.Panel
        value="application"
        tabIndex={-1}
        className="outline-none max-md:pt-5 md:min-h-0 md:flex-1 md:overflow-y-auto"
      >
        {children}
      </Tabs.Panel>
      <Tabs.Panel
        value="chat"
        tabIndex={-1}
        className="flex min-h-0 flex-1 flex-col border-t border-border outline-none max-md:-mx-4 max-md:mt-3"
      >
        {thread}
      </Tabs.Panel>
      <Tabs.Panel
        value="videos"
        tabIndex={-1}
        className="outline-none max-md:pt-5 md:min-h-0 md:flex-1 md:overflow-y-auto"
      >
        {videos}
      </Tabs.Panel>
    </Tabs.Root>
  );
}
