"use client";

import { useBrandApplications } from "@/features/applications/hooks";
import { useBrandFeed } from "@/features/brands/notification-hooks";
import { useMe } from "@/features/me/hooks";

/** Applications nobody on the brand's side has opened yet: the red badge on "Müraciətlər". */
export function useUnseenApplications() {
  const { data: me } = useMe();
  const { data } = useBrandApplications(!!me?.brand);
  return data?.filter((a) => !a.brand_seen_at).length ?? 0;
}

/** Unread "Bildirişlər" of the signed-in member: the red badge on the bell. */
export function useUnreadNotifications() {
  const { data } = useBrandFeed();
  return data?.unread ?? 0;
}
