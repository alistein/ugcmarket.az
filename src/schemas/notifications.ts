import { z } from "zod";

/**
 * A brand member's e-mail notifications (wiki decisions/brand-dashboard, D7; spec "Brand e-mail preferences",
 * D1–D14). Each person keeps their own settings; a person with no saved row has the defaults.
 */

/** The four e-mails sent when something happens. Each has its own template. */
export const BRAND_NOTIFICATIONS = [
  "new_application",
  "post_submitted",
  "deadline_soon",
  "team_joined",
] as const;
export type BrandNotification = (typeof BRAND_NOTIFICATIONS)[number];

/** Every kind of brand e-mail, the daily summary included: what one-click unsubscribe can turn off. */
export const BRAND_EMAIL_KINDS = [...BRAND_NOTIFICATIONS, "daily_summary"] as const;
export type BrandEmailKind = (typeof BRAND_EMAIL_KINDS)[number];

/** E-mails capped at one per listing per Baku day (`brand_notification_log`). */
export type CappedNotification = "deadline_soon" | "post_submitted";

/** New-application e-mails: one per application, the first 5 or 10 of the Baku day, or none. */
export const NEW_APPLICATION_MODES = ["each", "capped5", "capped10", "off"] as const;
export type NewApplicationMode = (typeof NEW_APPLICATION_MODES)[number];
/** How many new-application e-mails a mode allows per person per Baku day (`null`: no cap). */
export const NEW_APPLICATION_CAP: Record<NewApplicationMode, number | null> = {
  each: null,
  capped5: 5,
  capped10: 10,
  off: 0,
};

/** The on/off settings. */
export const BRAND_SWITCHES = [
  "daily_summary",
  "post_submitted",
  "chat_messages",
  "deadline_soon",
  "team_joined",
] as const;
export type BrandSwitch = (typeof BRAND_SWITCHES)[number];

export const BrandNotificationPrefs = z.object({
  /** A creator applied to one of the brand's listings. Default: up to 5 a day (D1). */
  new_application_mode: z.enum(NEW_APPLICATION_MODES),
  /** One e-mail at 19:00 Baku with the day's applications per listing (D5). On by default. */
  daily_summary: z.boolean(),
  /** A creator sent the link to their published video (at most one e-mail per listing per day). */
  post_submitted: z.boolean(),
  /** A live listing ends in 3 days. */
  deadline_soon: z.boolean(),
  /** Someone accepted an invitation to the team. */
  team_joined: z.boolean(),
  /**
   * "Mesajlar": a chat message unread for 10 minutes (spec "UGCMarket Chat: v1", D9). Left out of an answer
   * while its column is not in the database: the screens then do not show the switch.
   */
  chat_messages: z.boolean().optional(),
});
export type BrandNotificationPrefs = z.infer<typeof BrandNotificationPrefs>;

export const BRAND_NOTIFICATION_DEFAULTS: BrandNotificationPrefs = {
  new_application_mode: "capped5",
  daily_summary: true,
  post_submitted: true,
  deadline_soon: true,
  team_joined: true,
  chat_messages: true,
};

/** PATCH body: one or more settings. Shared by the dashboard and the e-mail settings page. */
export const BrandNotificationPrefsInput = BrandNotificationPrefs.partial().refine(
  (v) => Object.keys(v).length > 0,
  "validation.required",
);
export type BrandNotificationPrefsInput = z.infer<typeof BrandNotificationPrefsInput>;

/**
 * A creator's e-mail settings (spec "Application results for creators", D10; spec "Creator interest
 * notifications", D14). No saved row = the defaults: everything on.
 */
export const CreatorNotificationPrefs = z.object({
  /** A brand accepted or declined the creator's application. On by default. */
  application_results: z.boolean(),
  /** A brand opened their application, viewed their profile, opened their contacts or clicked Instagram. */
  brand_interest: z.boolean(),
  /** Monday's e-mail about the past week: interest, applications, new listings. */
  weekly_digest: z.boolean(),
  /** "Mesajlar": a brand's chat message unread for 10 minutes. Left out like the brand's. */
  chat_messages: z.boolean().optional(),
});
export type CreatorNotificationPrefs = z.infer<typeof CreatorNotificationPrefs>;
export const CREATOR_NOTIFICATION_DEFAULTS: CreatorNotificationPrefs = {
  application_results: true,
  brand_interest: true,
  weekly_digest: true,
  chat_messages: true,
};
/** The creator's switches, in the order the settings show them. */
export const CREATOR_SWITCHES = [
  "application_results",
  "chat_messages",
  "brand_interest",
  "weekly_digest",
] as const;
export type CreatorSwitch = (typeof CREATOR_SWITCHES)[number];

/** What a brand did that the creator hears about (spec "Creator interest notifications", D1). */
export const CREATOR_SIGNAL_KINDS = [
  "application_opened",
  "profile_viewed",
  "contacts_opened",
  "instagram_clicked",
] as const;
export type CreatorSignalKind = (typeof CREATOR_SIGNAL_KINDS)[number];

/**
 * Where a brand looked at a creator: the public profile page, or the applicant sheet in Müraciətlər
 * (which shows the whole profile, founders 2026-12-18). Analytics only; anything unknown is "profile".
 */
export const CREATOR_VIEW_SOURCES = ["profile", "sheet"] as const;
export const CreatorViewSource = z.enum(CREATOR_VIEW_SOURCES).catch("profile");
export type CreatorViewSource = z.infer<typeof CreatorViewSource>;

/** POST /api/creators/<handle>/signals: the one signal the browser reports (a click on a link). */
export const CreatorSignalInput = z.object({
  kind: z.literal("instagram_clicked"),
  from: CreatorViewSource.optional(),
});
export type CreatorSignalInput = z.infer<typeof CreatorSignalInput>;

export const CreatorNotificationPrefsInput = CreatorNotificationPrefs.partial().refine(
  (v) => Object.keys(v).length > 0,
  "validation.required",
);
export type CreatorNotificationPrefsInput = z.infer<typeof CreatorNotificationPrefsInput>;

/** The e-mail settings page (`/email-settings/<token>`): whose settings, and the settings. */
export type EmailSettingsView =
  | { audience: "brand"; email: string; prefs: BrandNotificationPrefs }
  | { audience: "creator"; email: string; prefs: CreatorNotificationPrefs };

/** PATCH /api/email-settings/<token>: brand or creator fields; the server keeps the token's own. */
export const EmailSettingsInput = BrandNotificationPrefs.partial()
  .extend(CreatorNotificationPrefs.partial().shape)
  .refine((v) => Object.keys(v).length > 0, "validation.required");
export type EmailSettingsInput = z.infer<typeof EmailSettingsInput>;

/**
 * Every kind one-click unsubscribe can turn off: the brand's and the creator's. `chat_messages` is on both
 * sides; the token says whose it is.
 */
export const EMAIL_SETTINGS_KINDS = [...BRAND_EMAIL_KINDS, ...CREATOR_SWITCHES] as const;
export type EmailSettingsKind = (typeof EMAIL_SETTINGS_KINDS)[number];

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
