"use client";

import { useBrandApplications } from "@/features/applications/hooks";
import { useMe } from "@/features/me/hooks";

/** Applications nobody on the brand's side has opened yet: the red badge on "Müraciətlər". */
export function useUnseenApplications() {
  const { data: me } = useMe();
  const { data } = useBrandApplications(!!me?.brand);
  return data?.filter((a) => !a.brand_seen_at).length ?? 0;
}
