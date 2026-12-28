"use client";

import { useEffect } from "react";
import { z } from "zod";
import { useRouter } from "@/i18n/navigation";
import { useSheetHistory } from "@/lib/use-sheet-history";
import { useUrlState } from "@/lib/use-url-state";
import { captureChat, chatGone, useChatDetail, useChatInbox } from "./hooks";
import type { ChatSide } from "./types";

const searchSchema = z.object({
  /** The open chat: its application's id. */
  chat: z.string().optional().catch(undefined),
  /** Brand: whose applicant sheet is open, and on which tab. */
  person: z.string().optional().catch(undefined),
  tab: z.string().optional().catch(undefined),
  /** "email": the visit came from a message's e-mail. Counted once, then gone from the URL. */
  from: z.string().optional().catch(undefined),
});

/** What both Mesajlar pages do with their URL. Uses `useSearchParams`: render inside `<Suspense>`. */
export function useMessagesUrl(side: ChatSide) {
  const [{ chat, person, from }, set] = useUrlState(searchSchema);
  const inbox = useChatInbox(side);
  const { error } = useChatDetail(inbox.data?.enabled && chat ? chat : null);
  const sheet = useSheetHistory();
  const router = useRouter();

  useEffect(() => {
    if (from !== "email" || !chat) return;
    captureChat("chat_email_clicked", chat, side);
    set({ from: undefined });
  }, [from, chat, side, set]);

  // No chat in the database yet: the page has nothing to show, the applications do.
  const { off } = inbox;
  useEffect(() => {
    if (off) router.replace(side === "brand" ? "/brand/applications" : "/me/applications");
  }, [off, router, side]);

  return {
    inbox,
    person,
    set,
    /** An unknown chat, or somebody else's, is not open: the list shows. */
    openId: inbox.data?.enabled && chat && !chatGone(error) ? chat : null,
    onOpen: (id: string | null) => {
      if (!id) return sheet.close(() => set({ chat: undefined }));
      // Phones: the chat is a page of its own, so the system's back closes it. From one chat to the next, no.
      if (!chat) sheet.opened();
      set({ chat: id }, { history: chat ? "replace" : sheet.history });
    },
  };
}
