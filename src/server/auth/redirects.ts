import "server-only";
import { NextResponse } from "next/server";
import { type Locale, routing, toLocale } from "@/i18n/routing";
import { safeNext, splitLocale, viaOnboarding } from "@/lib/auth-routes";

/** Locale for auth redirects: from `next` ("/ru/…"), else the next-intl cookie, else default. */
export function localeOf(request: Request, next: string | null): Locale {
  const fromNext = next ? splitLocale(next).locale : null;
  if (fromNext) return fromNext;
  const cookie = request.headers.get("cookie")?.match(/(?:^|;\s*)NEXT_LOCALE=([^;]+)/)?.[1];
  return cookie ? toLocale(cookie) : routing.defaultLocale;
}

/**
 * Relative Location on purpose: behind a proxy (Railway) `request.url` is the server's own address
 * (https://localhost:8080), so an absolute URL built from it sends people to localhost.
 * `path` must be a same-origin path starting with the locale ("/az/…"). 303 after a form POST: the
 * browser must GET the next page, not post to it.
 */
export function authRedirect(path: string, status: 303 | 307 = 307) {
  return new NextResponse(null, {
    status,
    headers: { Location: path, "Cache-Control": "private, no-store" },
  });
}

/** Validated post-auth destination, always through onboarding (role pick, then on to `next`). */
export function nextOf(request: Request, locale: Locale) {
  const next = safeNext(new URL(request.url).searchParams.get("next"), `/${locale}/onboarding`);
  return viaOnboarding(next, locale);
}

/** `error` is an i18n key suffix under auth.errors. */
export const loginWithError = (locale: Locale, error: string, status?: 303 | 307) =>
  authRedirect(`/${locale}/login?error=${encodeURIComponent(error)}`, status);
