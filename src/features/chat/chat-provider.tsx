"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useCallback, useContext, useMemo, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { useRouter } from "@/i18n/navigation";
import { useUrlState } from "@/lib/use-url-state";
import { ChatContext, type ChatEntry, DraftContext, type Drafts, SentContext } from "./chat-context";
import { LiveThread } from "./components/live-thread";
import { PushPrompt } from "./components/push-prompt";
import { useChatInbox } from "./hooks";
import { unreadChats } from "./merge";
import { usePushPrompt } from "./push";
import type { ChatSide } from "./types";

/**
 * The applicant sheet's place in the URL: `open` on Müraciətlər, `person` on Mesajlar (where `chat` is the
 * open chat), and `tab=chat` or `tab=videos` for its chat and its posts.
 */
const sheetSchema = z.object({
  open: z.string().optional().catch(undefined),
  person: z.string().optional().catch(undefined),
  tab: z.string().optional().catch(undefined),
});

/** The brand's chat for the dashboard. Reads the URL: render it inside `<Suspense>`. */
export function BrandChatProvider({ children }: { children: ReactNode }) {
  const outer = useContext(ChatContext);
  const { data: inbox } = useChatInbox("brand", !outer);
  const router = useRouter();
  const [{ open, person, tab }, set] = useUrlState(sheetSchema);
  const inSheet = person ?? open;
  const onTab = tab === "chat" || tab === "videos" ? tab : null;

  const own = useMemo<ChatEntry | null>(
    () =>
      inbox?.enabled
        ? {
            unread: unreadChats(inbox),
            has: (id) => inbox.chats.some((c) => c.id === id),
            open: (id) => router.push(`/brand/messages?chat=${id}`),
            sheet: {
              openId: onTab ? (inSheet ?? null) : null,
              tab: onTab ?? "chat",
              show: (id, next = "chat") => {
                if (!id) {
                  if (onTab) set({ tab: undefined });
                } else set({ ...(!person && { open: id }), tab: next });
              },
              unread: (id) => inbox.chats.find((c) => c.id === id)?.unread ?? 0,
              thread: (id, action) => (
                <LiveThread
                  key={id}
                  id={id}
                  side="brand"
                  embedded
                  onOpenVideo={() => set({ tab: "videos" })}
                  action={() => action}
                  className="flex-1"
                />
              ),
            },
          }
        : null,
    [inbox, router, inSheet, onTab, person, set],
  );
  return <ChatContext value={outer ?? own}>{children}</ChatContext>;
}

/** What the chat needs above its screens: the drafts, and the question about notifications. */
export function ChatRuntime({ side, children }: { side: ChatSide; children: ReactNode }) {
  const t = useTranslations("chat.push");
  const [texts, setTexts] = useState<Drafts["texts"]>({});
  const set = useCallback<Drafts["set"]>((id, text) => setTexts((all) => ({ ...all, [id]: text })), []);
  const drafts = useMemo(() => ({ texts, set }), [texts, set]);
  const push = usePushPrompt();
  return (
    <SentContext value={push.ask}>
      <DraftContext value={drafts}>{children}</DraftContext>
      <PushPrompt
        open={push.open}
        mode={push.mode}
        side={side}
        onLater={push.later}
        onAllow={() =>
          void push.allow().then((answer) => {
            if (answer === "granted") toast.success(t("on"));
            else toast(t("off"));
          })
        }
      />
    </SentContext>
  );
}
