"use client";

import { QueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { notFound } from "next/navigation";
import { Suspense, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/shared/app-shell";
import { Button } from "@/components/ui/button";
import { VideoLinkDialog } from "@/features/applications/components/accepted-application";
import { MyApplications } from "@/features/applications/components/my-applications";
import { ChatThread } from "@/features/chat/components/chat-thread";
import { MessagesPage, THREAD_PAGE } from "@/features/chat/components/messages-page";
import { PushPrompt } from "@/features/chat/components/push-prompt";
import { creatorKeys } from "@/features/creators/hooks";
import { meKeys } from "@/features/me/keys";
import { LockMoment, MailMoment } from "../moments";
import { PreviewFrame } from "../preview-frame";
import { BRAND_NAME, CREATOR_NAME, creatorCanWrite, creatorChats } from "../sample";
import {
  APPLICATION_ID,
  chatOpened,
  type CreatorView,
  type Scenario,
  send,
  update,
  useScenario,
} from "../scenario";

/** The creator's side of the chat walkthrough, in the real app screens. Framed by /ui-kit/chat, or on its own. */
export default function Page() {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_SHOW_UI_KIT !== "1") notFound();
  return (
    <Suspense>
      <Creator />
    </Suspense>
  );
}

function Creator() {
  const s = useScenario();
  // Keyed by the jump: a new step starts with every dialog closed.
  return s && <CreatorPreview key={s.run} scenario={s} />;
}

const PATHS: Partial<Record<string, CreatorView>> = {
  "/me/applications": "applications",
  "/me/messages": "messages",
};

function CreatorPreview({ scenario: s }: { scenario: Scenario }) {
  const t = useTranslations("chat");
  const tv = useTranslations("myApplications.video");
  const [client] = useState(seeded);
  // The application the video is for; it stays while the dialog closes.
  const [linking, setLinking] = useState({ id: APPLICATION_ID, open: false });
  const view = s.creator;
  const lastText = s.messages.findLast((m) => m.kind === "text" && m.application_id === APPLICATION_ID);

  const openChat = (id: string | null) =>
    update((now) => ({
      creator: "messages",
      creatorChat: id,
      ...chatOpened(now, "creator", id),
    }));

  if (view === "mail")
    return (
      <MailMoment
        to="Aysel"
        from={BRAND_NAME}
        time="11:14"
        message={lastText?.text ?? ""}
        onOpen={() => openChat(APPLICATION_ID)}
      />
    );
  if (view === "lock")
    return <LockMoment from={BRAND_NAME} message={lastText} onOpen={() => openChat(APPLICATION_ID)} />;
  const open = creatorChats(s).find((c) => c.id === s.creatorChat);
  return (
    <PreviewFrame
      scenario={s}
      client={client}
      chat={{
        path: view === "messages" ? "/me/messages" : "/me/applications",
        unread: creatorChats(s).filter((c) => c.unread > 0).length,
        has: (id) => creatorCanWrite(s, id),
        open: openChat,
      }}
      onLink={(path) => {
        const to = PATHS[path];
        if (to === "messages") openChat(null);
        else if (to) update({ creator: to });
        return !!to;
      }}
    >
      <AppShell bleed={view === "messages"}>
        {view === "messages" ? (
          <MessagesPage
            side="creator"
            chats={creatorChats(s)}
            openId={s.creatorChat}
            onOpen={(id) => openChat(id)}
            thread={
              open && (
                <ChatThread
                  chat={open}
                  side="creator"
                  onBack={() => openChat(null)}
                  onSend={(text) => send("creator", text, open.id)}
                  onAddVideo={() => setLinking({ id: open.id, open: true })}
                  onReport={(input) => {
                    if (input.block) update((now) => ({ blocked: [...now.blocked, open.id] }));
                    toast.success(t("report.sent"));
                  }}
                  action={
                    open.listing.result === "accepted" && (
                      // Coral until the link is there: the one thing left to do. Changing it is white (founders, 2026-12-22).
                      <Button
                        variant={open.listing.post_url ? "outline" : "default"}
                        size="sm"
                        className="max-md:h-9"
                        onClick={() => setLinking({ id: open.id, open: true })}
                      >
                        {tv(open.listing.post_url ? "change" : "dialogTitle")}
                      </Button>
                    )
                  }
                  className={THREAD_PAGE}
                />
              )
            }
          />
        ) : (
          <MyApplications key={s.run} />
        )}
      </AppShell>
      <VideoLinkDialog
        key={linking.id}
        open={linking.open}
        onOpenChange={(open) => setLinking((l) => ({ ...l, open }))}
        applicationId={linking.id}
        current={s.posts[linking.id] ?? ""}
      />
      <PushPrompt
        open={s.push === "asking"}
        onLater={() => update({ push: "off" })}
        onAllow={() => {
          update({ push: "on" });
          toast.success(t("push.on"));
        }}
      />
    </PreviewFrame>
  );
}

function seeded() {
  const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  const creator = { id: "cr0", handle: "aysel", display_name: CREATOR_NAME, avatar_url: null };
  qc.setQueryData(meKeys.all, {
    id: "u2",
    email: "aysel@example.com",
    role: "creator",
    status: "active",
    full_name: CREATOR_NAME,
    creator,
    brand: null,
  });
  qc.setQueryData(creatorKeys.mine, creator);
  return qc;
}
