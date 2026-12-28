// Public env vars (safe in the browser). Server secrets live in src/server/env.ts.
export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  posthogKey: process.env.NEXT_PUBLIC_POSTHOG_KEY ?? "",
  /**
   * Auth emails (signup confirmation, email codes, password reset). Off until the domain and
   * SMTP (Resend) are set up: password + Google only, no "Confirm email" in Supabase. Set "1" to enable.
   */
  authEmail: process.env.NEXT_PUBLIC_AUTH_EMAIL === "1",
  /**
   * Google OAuth Web client ID. When set, Google sign-in runs on our own domain (Google Identity
   * Services + signInWithIdToken), so Google's screen shows ugcmarket.az instead of supabase.co.
   * Empty → the Supabase redirect flow.
   */
  googleClientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "",
  /** Web Push public key (chat notifications). Empty → push is off and nobody is asked. */
  vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "",
  posthogHost: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://eu.i.posthog.com",
};
