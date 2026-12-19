"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/features/me/hooks";
import { api } from "@/lib/api-client";
import type { BrandFeedKind, BrandNotificationPrefs, BrandNotificationPrefsInput } from "@/schemas";

/** Each member keeps their own switches, so the viewer is part of the key. */
export const notificationKeys = {
  prefs: (userId: string | undefined) => ["brands", "notifications", userId] as const,
  update: ["brands", "notifications", "update"] as const,
  feed: (userId: string | undefined) => ["brands", "notifications", "feed", userId] as const,
};

/** The signed-in member's e-mail notification switches. Waits for `me`. */
export function useNotificationPrefs(enabled = true) {
  const { data: me } = useMe(enabled);
  return useQuery({
    queryKey: notificationKeys.prefs(me?.id),
    queryFn: () => api<BrandNotificationPrefs>("/brand/notifications"),
    enabled: enabled && !!me,
  });
}

/** Flips the switch at once; a failed save puts back only the switches that save changed. */
export function useUpdateNotificationPrefs() {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const key = notificationKeys.prefs(me?.id);
  return useMutation({
    mutationKey: notificationKeys.update,
    mutationFn: (input: BrandNotificationPrefsInput) =>
      api<BrandNotificationPrefs>("/brand/notifications", { method: "PATCH", json: input }),
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<BrandNotificationPrefs>(key);
      if (previous) qc.setQueryData<BrandNotificationPrefs>(key, { ...previous, ...input });
      return { previous };
    },
    onError: (_error, input, context) => {
      const previous = context?.previous;
      if (!previous) return;
      qc.setQueryData<BrandNotificationPrefs>(key, (current) => {
        if (!current) return previous;
        const back = Object.fromEntries(
          Object.keys(input).map((name) => [name, previous[name as keyof BrandNotificationPrefs]]),
        );
        return { ...current, ...back };
      });
    },
    onSuccess: (prefs) => {
      // With another save still on its way, its optimistic value stays until its own answer arrives.
      if (qc.isMutating({ mutationKey: notificationKeys.update }) <= 1) qc.setQueryData(key, prefs);
    },
  });
}

export type FeedItem = {
  id: string;
  kind: BrandFeedKind;
  campaign_id: string | null;
  application_id: string | null;
  /** Display snapshot: listing title, creator or member name. */
  data: { title?: string; name?: string };
  created_at: string;
  read_at: string | null;
};
export type Feed = { items: FeedItem[]; unread: number };

/** "Bildirişlər". Polled every 5 minutes: the sidebar badge stays fresh without Realtime. */
export function useBrandFeed(enabled = true) {
  const { data: me } = useMe(enabled);
  return useQuery({
    queryKey: notificationKeys.feed(me?.id),
    queryFn: () => api<Feed>("/brand/notifications/feed"),
    enabled: enabled && !!me?.brand,
    refetchInterval: 300_000,
  });
}

/** Marks some (`ids`) or all notifications read, at once in the list; a failure refetches. */
export function useMarkFeedRead() {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const key = notificationKeys.feed(me?.id);
  return useMutation({
    mutationFn: (ids?: string[]) =>
      api<{ read_at: string }>("/brand/notifications/feed", { method: "PATCH", json: { ids } }),
    onMutate: async (ids) => {
      await qc.cancelQueries({ queryKey: key });
      const now = new Date().toISOString();
      qc.setQueryData<Feed>(key, (feed) => {
        if (!feed) return feed;
        let marked = 0;
        const items = feed.items.map((n) => {
          if (n.read_at || (ids && !ids.includes(n.id))) return n;
          marked += 1;
          return { ...n, read_at: now };
        });
        return { items, unread: ids ? Math.max(0, feed.unread - marked) : 0 };
      });
    },
    onError: () => qc.invalidateQueries({ queryKey: key }),
  });
}
