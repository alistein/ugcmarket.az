import { z } from "zod";

/**
 * A brand member's e-mail notifications (wiki decisions/brand-dashboard, D7). Each member keeps their
 * own switches; a member with no saved row has everything on.
 */
export const BRAND_NOTIFICATIONS = [
  "new_application",
  "post_submitted",
  "deadline_soon",
  "team_joined",
] as const;
export type BrandNotification = (typeof BRAND_NOTIFICATIONS)[number];

/** E-mails that are capped at one per listing per Baku day (`brand_notification_log`). */
export type CappedNotification = Extract<
  BrandNotification,
  "new_application" | "deadline_soon" | "post_submitted"
>;

export const BrandNotificationPrefs = z.object({
  /** A creator applied to one of the brand's listings (at most one e-mail per listing per day). */
  new_application: z.boolean(),
  /** A creator sent the link to their published video (at most one e-mail per listing per day). */
  post_submitted: z.boolean(),
  /** A live listing ends in 3 days. */
  deadline_soon: z.boolean(),
  /** Someone accepted an invitation to the team. */
  team_joined: z.boolean(),
});
export type BrandNotificationPrefs = z.infer<typeof BrandNotificationPrefs>;

/** PATCH body: one or more switches. */
export const BrandNotificationPrefsInput = BrandNotificationPrefs.partial().refine(
  (v) => Object.keys(v).length > 0,
  "validation.required",
);
export type BrandNotificationPrefsInput = z.infer<typeof BrandNotificationPrefsInput>;

/** Everything that shows up in the dashboard's "Bildirişlər" (in-app; some kinds also e-mail). */
export const BRAND_FEED_KINDS = [
  "new_application",
  "post_submitted",
  "team_joined",
  "deadline_soon",
  "listing_approved",
  "listing_rejected",
  "brand_approved",
  "brand_rejected",
] as const;
export type BrandFeedKind = (typeof BRAND_FEED_KINDS)[number];

/** PATCH /api/brand/notifications/feed: mark some (ids) or all as read. */
export const BrandFeedReadInput = z.object({ ids: z.array(z.uuid()).min(1).max(100).optional() });
export type BrandFeedReadInput = z.infer<typeof BrandFeedReadInput>;
