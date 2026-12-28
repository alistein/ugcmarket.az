"use client";

import {
  type QueryClient,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import posthog from "posthog-js";
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { applicationKeys } from "@/features/applications/hooks";
import { useMe } from "@/features/me/hooks";
import { ApiClientError, api } from "@/lib/api-client";
import type { ChatReportInput } from "@/schemas/chat";
import { chatKeys } from "./keys";
import {
  addSent,
  type CachedChat,
  lastId,
  mergeChat,
  type Outgoing,
  patchInbox,
  pendingOutbox,
  unreadAfter,
} from "./merge";
import type { ChatDetail, ChatInbox, ChatMessage, ChatSide } from "./types";

export { chatKeys };

const status = (e: unknown) => (e instanceof ApiClientError ? e.status : null);
/** The server understood and said no: asking again changes nothing. */
const refused = (e: unknown) => {
  const s = status(e);
  return s !== null && s >= 400 && s < 500 && s !== 408 && s !== 429;
};
const retry = (count: number, e: unknown) => !refused(e) && count < 2;

// ── Reading ───────────────────────────────────────────────────────────────

const INBOX_EVERY = 60_000;
/**
 * When the list was last asked for. The open chat writes its own row into the list, and every write starts a
 * query's `refetchInterval` over: a fixed minute would never pass while somebody is chatting.
 */
const askedAt = new WeakMap<QueryClient, number>();
const untilNextInbox = (qc: QueryClient) => {
  const at = askedAt.get(qc);
  return at === undefined ? INBOX_EVERY : Math.max(1_000, at + INBOX_EVERY - Date.now());
};

/** Puts the open chat's row into the list; does not touch the list when the row says the same. */
function writeRow(qc: QueryClient, viewer: string | undefined, chat: CachedChat) {
  qc.setQueryData<ChatInbox>(chatKeys.inbox(viewer), (inbox) => {
    const next = patchInbox(inbox, chat);
    return next === inbox ? undefined : next;
  });
}

/** Every chat of this side: every minute, and whenever the tab gets the focus back. */
export function useChatInbox(side: ChatSide, enabled = true) {
  const qc = useQueryClient();
  const { data: me } = useMe(enabled);
  const mine =
    side === "creator" ? me?.role === "creator" && !!me.creator : me?.role === "brand" && !!me.brand;
  const { data, isError } = useQuery({
    queryKey: chatKeys.inbox(me?.id),
    queryFn: ({ signal }) => {
      askedAt.set(qc, Date.now());
      return api<ChatInbox>("/chats", { signal });
    },
    enabled: enabled && mine,
    // Not in the database yet: no need to ask every minute.
    refetchInterval: (q) => (q.state.data?.enabled === false ? false : untilNextInbox(qc)),
    refetchOnWindowFocus: "always",
  });
  return { data, isError, off: (!!me && !mine) || data?.enabled === false };
}

/**
 * One chat, every 5 seconds while the tab is visible. After the first answer only what is newer is asked for
 * and added to what is here; the rest (seen marks, closed, the listing) comes fresh each time.
 */
export function useChatDetail(id: string | null) {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const key = chatKeys.detail(me?.id, id);
  return useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => {
      const after = qc.getQueryData<CachedChat>(key)?.cursor;
      const got = await api<ChatDetail>(
        `/chats/${encodeURIComponent(id!)}${after ? `?after=${after}` : ""}`,
        { signal },
      );
      // Read again: a message may have been sent meanwhile.
      const prev = qc.getQueryData<CachedChat>(key);
      const next = mergeChat(prev, got);
      writeRow(qc, me?.id, next);
      // Decided, or the video added, on the other side or by a colleague: the applications say so too.
      if (
        prev &&
        (prev.listing.result !== next.listing.result || prev.listing.post_url !== next.listing.post_url)
      )
        void qc.invalidateQueries({ queryKey: applicationKeys.all });
      return next;
    },
    enabled: !!id && !!me,
    staleTime: 0,
    refetchInterval: (q) => (refused(q.state.error) ? false : 5_000),
    refetchOnWindowFocus: "always",
  });
}

/** Not there, or not theirs: the pages show the list instead. */
export const chatGone = (error: unknown) => [400, 403, 404, 422].includes(status(error) ?? 0);

/** The lists and the open chat, after something that changed them elsewhere. */
export const refreshChats = (qc: QueryClient) => qc.invalidateQueries({ queryKey: chatKeys.all });

/** Changes one chat in the cache, and its row in the list with it. */
function patchChat(
  qc: QueryClient,
  viewer: string | undefined,
  id: string,
  change: (chat: CachedChat) => CachedChat,
) {
  const next = qc.setQueryData<CachedChat>(chatKeys.detail(viewer, id), (chat) => chat && change(chat));
  if (next) writeRow(qc, viewer, next);
}

/** A refusal in words. Nothing for a lost connection: the message itself says it was not sent. */
function useRefusalToast() {
  const t = useTranslations();
  return useCallback(
    (e: unknown, always = false) => {
      if (!always && !refused(e)) return;
      const key = e instanceof ApiClientError ? e.message : "errors.unknown";
      toast.error(t.has(key as never) ? t(key as never) : t("errors.unknown"));
    },
    [t],
  );
}

// ── Writing ───────────────────────────────────────────────────────────────

/**
 * What this person wrote in a chat and the server does not have yet. Each message is a mutation of its own
 * that stays in the cache until it is sent or thrown away, so it outlives the screen: leaving the chat loses
 * nothing. One chat's messages go one after another, in the order they were written; the `client_id` makes
 * sending again safe.
 */
export function useChatOutbox(id: string, side: ChatSide, onSent?: () => void) {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const viewer = me?.id;
  const { data: chat } = useChatDetail(id);
  const refusal = useRefusalToast();

  const all = useMutationState({
    filters: { mutationKey: chatKeys.outbox(viewer), predicate: (m) => m.state.status !== "success" },
    select: (m) => ({ ...(m.state.variables as Outgoing), failed: m.state.status === "error" }),
  });
  const items = useMemo(() => {
    const mine = all.filter((o) => o.chat_id === id);
    return chat ? pendingOutbox(chat, mine, side) : mine;
  }, [all, chat, id, side]);

  const send = (text: string) => {
    const message: Outgoing = {
      chat_id: id,
      client_id: crypto.randomUUID(),
      text,
      after: lastId(chat?.messages ?? []) ?? "0",
      created_at: new Date().toISOString(),
    };
    const mutation = qc.getMutationCache().build<ChatMessage, Error, Outgoing, unknown>(qc, {
      mutationKey: chatKeys.outbox(viewer),
      scope: { id: `chat-${id}` },
      // Not sent: kept until the person decides.
      gcTime: Infinity,
      retry,
      mutationFn: ({ text, client_id, after }) =>
        api<ChatMessage>(`/chats/${id}/messages`, {
          method: "POST",
          json: { text, client_id, seen: after },
          signal: AbortSignal.timeout(20_000),
        }),
      onSuccess: (m) => {
        const known = qc.getQueryData<CachedChat>(chatKeys.detail(viewer, id));
        patchChat(qc, viewer, id, (c) => ({
          ...addSent(c, m, message.client_id),
          unread: unreadAfter(c, message, side),
        }));
        // The brand's first message made the chat: the list does not have it yet.
        if (!known?.exists) void refreshChats(qc);
      },
      onError: (e) => {
        refusal(e);
        // Declined or closed meanwhile: the screen has to say so now, not at the next poll.
        if (refused(e)) void refreshChats(qc);
      },
    });
    run(mutation, message);
  };
  type Sending = ReturnType<ReturnType<typeof qc.getMutationCache>["build"]>;
  const run = (mutation: { execute: (v: Outgoing) => Promise<unknown> }, message: Outgoing) =>
    void mutation.execute(message).then(
      () => {
        qc.getMutationCache().remove(mutation as unknown as Sending);
        onSent?.();
      },
      () => undefined,
    );
  const find = (clientId: string) =>
    qc.getMutationCache().find({
      mutationKey: chatKeys.outbox(viewer),
      predicate: (m) => (m.state.variables as Outgoing | undefined)?.client_id === clientId,
    });
  return {
    items,
    send,
    resend: (clientId: string) => {
      const m = find(clientId);
      if (m?.state.status === "error") run(m, m.state.variables as Outgoing);
    },
    discard: (clientId: string) => {
      const m = find(clientId);
      if (m?.state.status === "error") qc.getMutationCache().remove(m);
    },
  };
}

const onVisibility = (change: () => void) => {
  document.addEventListener("visibilitychange", change);
  return () => document.removeEventListener("visibilitychange", change);
};
const useDocumentVisible = () =>
  useSyncExternalStore(
    onVisibility,
    () => document.visibilityState === "visible",
    () => false,
  );

/**
 * Tells the server the chat was read: only when its newest message is really on screen (`atEnd`, in a visible
 * tab) and something in it is unread. Once per message, not on every poll.
 */
export function useReadChat(chat: CachedChat | undefined, atEnd: boolean) {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const visible = useDocumentVisible();
  const told = useRef<string | null>(null);
  const { mutate } = useMutation({
    retry: (count, e) => !refused(e) && count < 5,
    mutationFn: ({ id, up_to }: { id: string; up_to: string }) =>
      api<{ read: boolean }>(`/chats/${id}/read`, { method: "POST", json: { up_to } }),
    onMutate: ({ id, up_to }) =>
      patchChat(qc, me?.id, id, (c) => (lastId(c.messages) === up_to ? { ...c, unread: 0 } : c)),
    onSuccess: () => {
      // A list on its way was asked for before this: it would bring the old count back.
      const key = chatKeys.inbox(me?.id);
      if (qc.isFetching({ queryKey: key })) void qc.invalidateQueries({ queryKey: key });
    },
    onError: () => {
      told.current = null;
    },
  });
  const id = chat?.id;
  const upTo = chat && chat.unread > 0 && atEnd && visible ? lastId(chat.messages) : undefined;
  useEffect(() => {
    if (!id || !upTo || told.current === `${id}:${upTo}`) return;
    told.current = `${id}:${upTo}`;
    mutate({ id, up_to: upTo });
  }, [id, upTo, mutate]);
}

/** Brand: asks the creator for the video's link. */
export function useAskVideo() {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const refusal = useRefusalToast();
  return useMutation({
    mutationFn: (id: string) => api<ChatMessage>(`/chats/${id}/video-request`, { method: "POST" }),
    onSuccess: (m, id) => {
      const known = qc.getQueryData<CachedChat>(chatKeys.detail(me?.id, id));
      patchChat(qc, me?.id, id, (c) => ({ ...addSent(c, m), can_ask_video: false }));
      if (!known?.exists) void refreshChats(qc);
    },
    onError: (e) => {
      refusal(e, true);
      if (refused(e)) void refreshChats(qc);
    },
  });
}

export function useReportChat() {
  const qc = useQueryClient();
  const t = useTranslations("chat.report");
  const refusal = useRefusalToast();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string } & ChatReportInput) =>
      api<{ closed: boolean }>(`/chats/${id}/report`, { method: "POST", json: input }),
    onSuccess: ({ closed }) => {
      toast.success(t("sent"));
      if (closed) void refreshChats(qc);
    },
    onError: (e) => refusal(e, true),
  });
}

// ── Analytics (ids and side only, never a text) ───────────────────────────

export function captureChat(
  event: "chat_opened" | "chat_instagram_clicked" | "chat_email_clicked",
  id: string,
  side: ChatSide,
) {
  if (posthog.__loaded) posthog.capture(event, { application_id: id, side });
}
