"use client";

import { type ReactNode, useContext, useMemo } from "react";
import { useRouter } from "@/i18n/navigation";
import { ChatContext, type ChatEntry } from "./chat-context";
import { useChatInbox } from "./hooks";
import { unreadChats } from "./merge";

/**
 * The creator's chat for the header, the tab bar and the application cards. The creator layout has one, and so
 * has `AppHeader` for the public pages; inside another one it changes nothing.
 */
export function CreatorChatProvider({ children }: { children: ReactNode }) {
  const outer = useContext(ChatContext);
  const { data: inbox } = useChatInbox("creator", !outer);
  const router = useRouter();
  const own = useMemo<ChatEntry | null>(
    () =>
      inbox?.enabled
        ? {
            unread: unreadChats(inbox),
            // `waiting`: only a decline the brand took back, so there is nothing to answer yet.
            has: (id) => inbox.chats.some((c) => c.id === id && !c.waiting),
            open: (id) => router.push(`/me/messages?chat=${id}`),
          }
        : null,
    [inbox, router],
  );
  return <ChatContext value={outer ?? own}>{children}</ChatContext>;
}
