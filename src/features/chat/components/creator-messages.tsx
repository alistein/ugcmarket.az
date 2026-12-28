"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { VideoLinkDialog } from "@/features/applications/components/accepted-application";
import type { ChatSummary } from "../types";
import { useMessagesUrl } from "../use-messages-url";
import { LiveThread } from "./live-thread";
import { MessagesPage, THREAD_PAGE } from "./messages-page";

/** /me/messages: the creator's chats with brands. `?chat=` is the open one. */
export function CreatorMessages() {
  const tv = useTranslations("myApplications.video");
  const { inbox, openId, onOpen } = useMessagesUrl("creator");
  // The application the video is for; it stays while the dialog closes.
  const [linking, setLinking] = useState<{ id: string; url: string; open: boolean } | null>(null);
  const addVideo = (chat: ChatSummary) =>
    setLinking({ id: chat.id, url: chat.listing.post_url ?? "", open: true });
  if (inbox.off) return null;
  return (
    <>
      <MessagesPage
        side="creator"
        chats={inbox.data?.chats ?? []}
        state={inbox.data ? undefined : inbox.isError ? "error" : "loading"}
        openId={openId}
        onOpen={onOpen}
        thread={
          openId && (
            <LiveThread
              key={openId}
              id={openId}
              side="creator"
              onBack={() => onOpen(null)}
              onAddVideo={addVideo}
              action={(chat) =>
                chat.listing.result === "accepted" && (
                  // Coral until the link is there: the one thing left to do. Changing it is white (founders, 2026-12-22).
                  <Button
                    variant={chat.listing.post_url ? "outline" : "default"}
                    size="sm"
                    className="max-md:h-9"
                    onClick={() => addVideo(chat)}
                  >
                    {tv(chat.listing.post_url ? "change" : "dialogTitle")}
                  </Button>
                )
              }
              className={THREAD_PAGE}
            />
          )
        }
      />
      {linking && (
        <VideoLinkDialog
          key={linking.id}
          open={linking.open}
          onOpenChange={(open) => setLinking((l) => l && { ...l, open })}
          applicationId={linking.id}
          current={linking.url}
        />
      )}
    </>
  );
}
