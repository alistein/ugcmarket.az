"use client";

import { Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { MagnifierIcon } from "@solar-icons/react/linear/magnifier";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { cn } from "@/lib/utils";
import type { ChatSide, ChatSummary } from "../types";
import { ChatList, ChatListSkeleton } from "./chat-list";

/** The open chat's place here: beside the list, on phones a full-screen page over the tab bar. */
export const THREAD_PAGE = "max-md:fixed max-md:inset-0 max-md:z-45";

/**
 * Mesajlar, for a brand's team and for a creator. From 768px: the list and the open chat side by
 * side, edge to edge like WhatsApp and Instagram, no card around them (founders, 2026-12-22): the shell gives it
 * the room with `bleed`.
 * Phones: the list, and the open chat as a full-screen page over the tab bar.
 */
export function MessagesPage({
  side,
  chats,
  openId,
  onOpen,
  thread,
  state,
}: {
  side: ChatSide;
  chats: ChatSummary[];
  /** null: only the list (phones) or nothing chosen yet. */
  openId: string | null;
  onOpen: (id: string | null) => void;
  /** The open chat (`THREAD_PAGE` on it); nothing: only the list. */
  thread: ReactNode;
  /** The list itself is loading, or could not be loaded. */
  state?: "loading" | "error";
}) {
  const t = useTranslations("chat");
  const tc = useTranslations("common");
  const [query, setQuery] = useState("");
  const [onlyUnread, setOnlyUnread] = useState(false);
  const words = query.trim().toLocaleLowerCase();
  const shown = chats.filter(
    (c) =>
      (!onlyUnread || c.unread > 0 || c.id === openId) &&
      `${c.name} ${c.listing.title}`.toLocaleLowerCase().includes(words),
  );
  const unread = chats.filter((c) => c.unread > 0).length;
  return (
    <div
      className={cn(
        "md:grid md:grid-cols-[clamp(240px,34%,360px)_minmax(0,1fr)] md:border-border md:bg-card",
        side === "brand" ? "md:h-dvh md:border-l" : "md:h-full md:border-t",
      )}
    >
      <div className="flex min-h-0 flex-col gap-3 md:border-r md:border-border md:pt-5">
        <h1 className="m-0 text-2xl leading-[1.2] font-semibold tracking-[-0.025em] md:px-5">{t("title")}</h1>
        {chats.length > 0 && (
          <div className="flex shrink-0 flex-col gap-2.5 md:px-4">
            <label className="flex h-10 items-center gap-2 rounded-full bg-muted px-3.5 text-muted-foreground focus-within:ring-4 focus-within:ring-ring/15 max-md:h-11">
              {side === "brand" ? (
                <MagnifierIcon aria-hidden="true" className="size-[18px] shrink-0" />
              ) : (
                <HugeiconsIcon icon={Search01Icon} strokeWidth={2} className="size-[18px] shrink-0" />
              )}
              <input
                type="search"
                enterKeyHint="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label={t(side === "brand" ? "searchBrand" : "searchCreator")}
                placeholder={t(side === "brand" ? "searchBrand" : "searchCreator")}
                className="h-full min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground md:text-sm [&::-webkit-search-cancel-button]:appearance-none"
              />
            </label>
            <div role="group" aria-label={t("title")} className="flex gap-1.5">
              {[false, true].map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  aria-pressed={onlyUnread === v}
                  onClick={() => setOnlyUnread(v)}
                  className="inline-flex h-8 touch-manipulation items-center gap-1.5 rounded-full bg-muted px-3 text-[13px] font-medium text-muted-foreground outline-none select-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/30 aria-pressed:bg-foreground aria-pressed:text-background max-md:h-11 max-md:px-4 max-md:text-sm"
                >
                  {t(v ? "onlyUnread" : "all")}
                  {v && unread > 0 && <span className="tabular-nums">{unread}</span>}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="min-h-0 flex-1 max-md:-mx-2.5 md:overflow-y-auto md:px-2 md:pb-2">
          {state === "loading" ? (
            <ChatListSkeleton />
          ) : state === "error" ? (
            <p role="alert" className="m-0 px-2.5 py-3 text-destructive">
              {tc("loadFailed")}
            </p>
          ) : (
            <ChatList chats={shown} side={side} openId={openId} onOpen={onOpen} filtered={chats.length > 0} />
          )}
        </div>
      </div>
      {thread ||
        (chats.length > 0 && (
          <p className="m-0 flex items-center justify-center bg-muted/40 text-muted-foreground max-md:hidden">
            {t("pick")}
          </p>
        ))}
    </div>
  );
}
