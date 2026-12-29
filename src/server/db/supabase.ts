import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { env } from "@/lib/env";
import { serverEnv } from "@/server/env";
import type { Database } from "@/types/database";

/**
 * The mobile app sends `Authorization: Bearer <access token>` instead of cookies.
 * Returns the token, or null for the web (cookie) path.
 */
export async function bearerToken(): Promise<string | null> {
  const value = (await headers()).get("authorization");
  const token = value?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  return token || null;
}

/**
 * For clients made per request. Without `autoRefreshToken: false` each one starts a 30 s timer that is never cleared
 * and keeps the client (and the request around it) in memory for good: most likely what hung the site on 2026-12-29.
 */
const NO_SESSION = { persistSession: false, autoRefreshToken: false } as const;

/** Acts as the signed-in user. RLS applies. Use in API routes by default. */
export async function createUserClient() {
  const token = await bearerToken();
  if (token) {
    // Mobile: the token is the session. Postgres sees the same JWT, so RLS is unchanged.
    return createSupabaseClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
  }
  const cookieStore = await cookies();
  return createServerClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a context that can't set cookies; proxy.ts refreshes the session.
        }
      },
    },
  });
}

/** Anonymous, cookie-less client for public reads (e.g. generateMetadata). RLS applies. */
export function createPublicClient() {
  return createSupabaseClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
    auth: NO_SESSION,
  });
}

/** Bypasses RLS. Admin actions and system jobs ONLY — never pass user input unchecked. */
export function createAdminClient() {
  return createSupabaseClient<Database>(env.supabaseUrl, serverEnv.supabaseServiceRoleKey, {
    auth: NO_SESSION,
  });
}
