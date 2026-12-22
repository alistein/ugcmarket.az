import "server-only";

export const serverEnv = {
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  emailFrom: process.env.EMAIL_FROM ?? "UGCMarket <team@mail.ugcmarket.az>",
  /** Founders who get an e-mail on every new registration (comma-separated). Empty → no e-mail. */
  adminNotifyEmails: (process.env.ADMIN_NOTIFY_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  /** Admin panel origin, for links in internal e-mails. */
  adminUrl: (process.env.ADMIN_URL || "https://admin.ugcmarket.az").replace(/\/$/, ""),

  // Social stats providers (src/server/social). Each is skipped when its vars are empty.
  igBusinessAccountId: process.env.IG_BUSINESS_ACCOUNT_ID ?? "",
  igGraphToken: process.env.IG_GRAPH_TOKEN ?? "",
  apifyToken: process.env.APIFY_TOKEN ?? "",
  apifyInstagramActor: process.env.APIFY_INSTAGRAM_ACTOR || "apify/instagram-profile-scraper",
  youtubeApiKey: process.env.YOUTUBE_API_KEY ?? "",
  /** Vercel Cron sends `Authorization: Bearer $CRON_SECRET`. */
  cronSecret: process.env.CRON_SECRET ?? "",

  /**
   * Web Push for chat messages (src/server/push.ts), with NEXT_PUBLIC_VAPID_PUBLIC_KEY. The subject is a
   * contact for the push services (`mailto:` or https). Any of the three empty → no push, silently.
   */
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY ?? "",
  vapidSubject: process.env.VAPID_SUBJECT ?? "",
};

/**
 * True when there is no Resend key, so nothing can be e-mailed. In production that is a broken setup
 * (it once silently dropped every e-mail for days), so it is logged as an error each time.
 */
export function resendKeyMissing(what: string): boolean {
  if (serverEnv.resendApiKey) return false;
  if (process.env.NODE_ENV === "production")
    console.error(`[email] RESEND_API_KEY is not set: ${what} was not sent`);
  return true;
}
