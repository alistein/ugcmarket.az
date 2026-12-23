"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/features/me/hooks";
import { api } from "@/lib/api-client";
import type { BrandNotificationPrefs, BrandNotificationPrefsInput } from "@/schemas";

/** Each member keeps their own switches, so the viewer is part of the key. */
export const notificationKeys = {
  prefs: (userId: string | undefined) => ["brands", "notifications", userId] as const,
  update: ["brands", "notifications", "update"] as const,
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
