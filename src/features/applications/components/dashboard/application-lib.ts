import { socialNumbers } from "@/features/creators/hooks";
import { isEnabledNetwork } from "@/schemas";
import type { StatusTone } from "@/components/dashboard/status-pill";
import type { BrandApplicationStatus } from "@/schemas";
import type { BrandApplication } from "../../hooks";

/** Pill colours of the team's status: new waits (sun), shortlisted is good (mint), contacted is info (sky). */
export const BRAND_STATUS_TONE: Record<BrandApplicationStatus, StatusTone> = {
  new: "sun",
  shortlisted: "mint",
  contacted: "sky",
  declined: "secondary",
};

/**
 * The creator's numbers on their main live network: checked ones when they exist for the same handle,
 * otherwise what they entered. `engagement` is likes per follower, known only for checked accounts.
 */
export function applicantNumbers(a: Pick<BrandApplication, "creator">) {
  const c = a.creator;
  const social = c?.creator_socials
    .filter((s) => isEnabledNetwork(s.network))
    .map((s) => ({
      handle: s.handle,
      // The helper reads only the handle, the network and the two entered numbers.
      ...socialNumbers(
        { creator_social_stats: c.creator_social_stats ?? undefined },
        { ...s, followers: s.followers ?? 0, verified: false },
      ),
    }))
    .sort((x, y) => (y.followers ?? 0) - (x.followers ?? 0))[0];
  const followers = social?.followers ?? null;
  const likes = social?.avg_likes ?? null;
  return {
    handle: social?.handle ?? null,
    followers,
    avg_views: social?.avg_views ?? null,
    engagement: followers && likes != null ? likes / followers : null,
  };
}
