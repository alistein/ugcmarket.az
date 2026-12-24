import { socialNumbers } from "@/features/creators/hooks";
import { isApplicationResult, isEnabledNetwork } from "@/schemas";
import type { StatusTone } from "@/components/dashboard/status-pill";
import type { BrandApplicationStatus } from "@/schemas";
import type { BrandApplication } from "../../hooks";

/** "New" is for applications nobody has opened yet: once opened, the badge goes (founders, 2026-12-22). */
export const showsStatus = (a: { brand_status: string; brand_seen_at: string | null }) =>
  a.brand_status !== "new" || !a.brand_seen_at;

/**
 * Accepted or declined, and the creator knows. When telling them failed the choice is still open, so choosing
 * again finishes it.
 */
export const isDecided = (a: Pick<BrandApplication, "brand_status" | "result">) =>
  isApplicationResult(a.brand_status) && (a.result === undefined || a.result === a.brand_status);

/** The shortlist is for applications without an answer: the creator is not told (founders, 2026-12-24). */
export const canShortlist = (a: Pick<BrandApplication, "brand_status">) =>
  !isApplicationResult(a.brand_status);

/** Closing the listing declines them: not accepted, and the creator has no answer yet. */
export const isUnchosen = (a: Pick<BrandApplication, "brand_status" | "result">) =>
  a.brand_status !== "accepted" && (a.result === undefined ? a.brand_status !== "declined" : !a.result);

/**
 * Pill colours of the team's status: new waits (sun), the private steps are info (sky), accepted is
 * good (mint), declined is grey.
 */
export const BRAND_STATUS_TONE: Record<BrandApplicationStatus, StatusTone> = {
  new: "sun",
  shortlisted: "sky",
  contacted: "sky",
  accepted: "mint",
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
