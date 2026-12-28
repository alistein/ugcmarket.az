"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatDate, formatTime } from "@/components/dashboard/format";
import { NamedAvatar } from "@/components/shared/named-avatar";
import { Skeleton } from "@/components/ui/skeleton";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import type { ChatSide, ChatSummary } from "../types";
import { UnreadBadge } from "./unread-badge";

/** Every chat of this side, the latest first: who, the listing, the last words. Unread ones are bold with a red count. */
export function ChatList({
  chats,
  side,
  openId,
  onOpen,
  filtered = false,
}: {
  chats: ChatSummary[];
  side: ChatSide;
  openId: string | null;
  onOpen: (id: string) => void;
  /** Nothing matches the search or the filter, as opposed to no chats at all. */
  filtered?: boolean;
}) {
  const t = useTranslations("chat");
  const lang = useLocale() as Locale;
  const lastText = (c: ChatSummary) => {
    const m = c.messages.at(-1);
    if (!m) return t("start");
    if (m.kind === "accepted")
      return side === "creator" ? t("event.acceptedCreator", { name: c.name }) : t("event.acceptedBrand");
    if (m.kind === "declined") return t(side === "creator" ? "event.declinedCreator" : "event.declinedBrand");
    if (m.kind === "video_request")
      return side === "creator" ? t("event.requestCreator", { name: c.name }) : t("event.requestBrand");
    if (m.kind === "video") return t(side === "creator" ? "event.videoCreator" : "event.videoBrand");
    return m.text;
  };
  const when = (iso: string) =>
    new Date(iso).toDateString() === new Date().toDateString() ? formatTime(iso) : formatDate(iso, lang);

  if (chats.length === 0)
    return (
      <p className="m-0 px-2.5 py-3 text-pretty text-muted-foreground">
        {t(filtered ? "noMatch" : side === "creator" ? "emptyCreator" : "empty")}
      </p>
    );
  return (
    <ul className="ph-no-capture m-0 flex list-none flex-col gap-0.5 p-0">
      {chats.map((c) => {
        const last = c.messages.at(-1);
        const { listing } = c;
        return (
          <li key={c.id}>
            <button
              type="button"
              aria-current={c.id === openId || undefined}
              onClick={() => onOpen(c.id)}
              className="flex w-full items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/30 aria-[current]:bg-muted"
            >
              <NamedAvatar name={c.name} src={c.avatar_url} square={side === "creator"} size="lg" single />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1 truncate text-[15px] font-semibold tracking-[-0.01em]">
                    {c.name}
                  </span>
                  {last && (
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                      {when(last.created_at)}
                    </span>
                  )}
                </span>
                <span className="flex gap-1 text-xs text-muted-foreground">
                  {/* The decision is words on the listing's own line, not one more pill: only once there is
                      one, so an undecided chat stays quiet (founders, 2026-12-22). */}
                  {listing.result && (
                    <span
                      className={cn("shrink-0", listing.result === "accepted" && "font-medium text-mint-ink")}
                    >
                      {t(
                        `status.${listing.result === "declined" && side === "creator" ? "declinedCreator" : listing.result}`,
                      )}
                      <span className="font-normal text-muted-foreground"> ·</span>
                    </span>
                  )}
                  <span className="min-w-0 truncate">{listing.title}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span
                    className={cn(
                      "min-w-0 flex-1 truncate text-sm",
                      c.unread ? "font-semibold text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {lastText(c)}
                  </span>
                  <UnreadBadge count={c.unread} />
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** The rows' places while the list loads. */
export function ChatListSkeleton() {
  return (
    <ul aria-hidden="true" className="m-0 flex list-none flex-col gap-0.5 p-0">
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className="flex items-center gap-3 px-2.5 py-2.5">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <span className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/5 rounded-full" />
            <Skeleton className="h-3 w-3/5 rounded-full" />
            <Skeleton className="h-3.5 w-4/5 rounded-full" />
          </span>
        </li>
      ))}
    </ul>
  );
}
