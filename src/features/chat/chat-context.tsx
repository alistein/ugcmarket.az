"use client";

import { createContext, type ReactNode, useContext, useState } from "react";
import { usePathname } from "@/i18n/navigation";

/**
 * The way into the chat for screens outside it: the sidebar and tab bars (Mesajlar, unread count), the
 * applicant sheet and the creator's application cards. Null means no chat (still loading, or its tables are
 * not in the database), so nothing about it shows. The real one comes from `chat-provider.tsx`; the
 * /ui-kit/chat preview gives its own.
 */
export type ChatEntry = {
  /** The preview only: the path the shell should mark as current, its pages do not live at the real ones. */
  path?: string;
  /** Chats with something unread, on this side. */
  unread: number;
  /** The chat with the application's creator (or brand) is open already: the brand wrote or accepted. */
  has: (applicationId: string) => boolean;
  open: (applicationId: string) => void;
  /** Brand: the chat and the creator's posts as tabs inside the applicant sheet, next to the application. */
  sheet?: {
    /** The application whose chat or posts tab is open; null shows the application. */
    openId: string | null;
    /** Which of the two it is. */
    tab: "chat" | "videos";
    /** Null goes back to the application. The tab is the chat unless said otherwise. */
    show: (applicationId: string | null, tab?: "chat" | "videos") => void;
    /**
     * The sheet closes or moves to another applicant. Only where the open tab is not in the page's URL (the
     * preview): the real pages drop it from the URL together with the open row.
     */
    leave?: () => void;
    /** Unseen messages in that chat. */
    unread: (applicationId: string) => number;
    /** `action` goes into the chat's bar (phones: accept, the sheet's own buttons are hidden there). */
    thread: (applicationId: string, action?: ReactNode) => ReactNode;
  };
};

export const ChatContext = createContext<ChatEntry | null>(null);

export const useChat = () => useContext(ChatContext);

/** The current path for navigation marks. */
export function useShellPath() {
  const pathname = usePathname();
  return useContext(ChatContext)?.path ?? pathname;
}

/**
 * Texts being written, by chat. They live above the pages, so a draft survives switching between chats and
 * between the applicant sheet and Mesajlar. Gone with the tab.
 */
export type Drafts = { texts: Record<string, string>; set: (id: string, text: string) => void };
export const DraftContext = createContext<Drafts | null>(null);

export function useDraft(id: string): [string, (text: string) => void] {
  const drafts = useContext(DraftContext);
  // The preview has no store: its field keeps the text itself.
  const [own, setOwn] = useState("");
  return drafts ? [drafts.texts[id] ?? "", (text) => drafts.set(id, text)] : [own, setOwn];
}

/** After a message was sent: may ask for push notifications (D10). */
export const SentContext = createContext<() => void>(() => {});
