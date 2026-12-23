"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useContext, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useMe } from "@/features/me/hooks";
import { SentContext } from "../chat-context";
import {
  captureChat,
  useAskVideo,
  useChatDetail,
  useChatInbox,
  useChatOutbox,
  useReadChat,
  useReportChat,
} from "../hooks";
import type { ChatSide, ChatSummary } from "../types";
import { ChatThread, ThreadSkeleton } from "./chat-thread";

/**
 * One chat on real data: the messages every few seconds, what was written here and is still on its way, the
 * seen mark, reports. Key it by the chat's id.
 */
export function LiveThread({
  id,
  side,
  embedded,
  onBack,
  onPerson,
  onAddVideo,
  onOpenVideo,
  action,
  className,
}: {
  id: string;
  side: ChatSide;
  embedded?: boolean;
  onBack?: () => void;
  onPerson?: () => void;
  onAddVideo?: (chat: ChatSummary) => void;
  onOpenVideo?: () => void;
  /** The chat's one action. Brand: asking for the video's link comes when there is no other. */
  action?: (chat: ChatSummary) => ReactNode;
  className?: string;
}) {
  const detail = useChatDetail(id);
  const inbox = useChatInbox(side);
  const outbox = useChatOutbox(id, side, useContext(SentContext));
  const report = useReportChat();
  const { data: me } = useMe();
  const t = useTranslations("chat");
  // Only an approved brand writes (the server refuses the rest).
  const unapproved = side === "brand" && !!me?.brand && me.brand.review_status !== "approved";
  const [atEnd, setAtEnd] = useState(true);
  useReadChat(detail.data, atEnd);

  const loaded = !!detail.data;
  useEffect(() => {
    if (loaded) captureChat("chat_opened", id, side);
  }, [loaded, id, side]);

  // The list already knows who it is with and about what: only the messages are still on their way.
  const chat: ChatSummary | undefined = detail.data ?? inbox.data?.chats.find((c) => c.id === id);
  const state = loaded ? undefined : detail.isError ? "error" : "loading";
  if (!chat)
    return (
      <ThreadSkeleton
        side={side}
        embedded={embedded}
        error={!!detail.error}
        onBack={onBack}
        className={className}
      />
    );
  return (
    <ChatThread
      chat={chat}
      side={side}
      embedded={embedded}
      state={state}
      locked={unapproved ? t("notApproved") : undefined}
      outbox={outbox.items}
      onSend={outbox.send}
      onResend={outbox.resend}
      onDiscard={outbox.discard}
      onAtEnd={setAtEnd}
      onReport={detail.data?.exists ? (input) => report.mutate({ id, ...input }) : undefined}
      onInstagram={() => captureChat("chat_instagram_clicked", id, side)}
      onBack={onBack}
      onPerson={onPerson}
      onAddVideo={onAddVideo && (() => onAddVideo(chat))}
      onOpenVideo={onOpenVideo}
      action={action?.(chat) || (side === "brand" && chat.can_ask_video && <AskVideoButton id={id} />)}
      className={className}
    />
  );
}

/** Accepted, but no link yet: the request goes to the creator as a note in the chat (founders, 2026-12-22). */
export function AskVideoButton({ id }: { id: string }) {
  const t = useTranslations("chat");
  const { data: me } = useMe();
  const ask = useAskVideo();
  if (me?.brand?.review_status !== "approved") return null;
  return (
    <Button size="dash" disabled={ask.isPending} onClick={() => ask.mutate(id)}>
      {t("askVideo")}
    </Button>
  );
}
