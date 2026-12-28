import { type NextRequest, NextResponse } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";
import { isGuestOnlyPath, isProtectedPath, safeNext, splitLocale, viaOnboarding } from "@/lib/auth-routes";
import { portfolioRoute } from "@/lib/portfolio";
import { updateSession } from "@/lib/supabase/proxy";

const handleI18n = createIntlMiddleware(routing);

/** Redirect while keeping any refreshed auth cookies from `from`. */
function redirectWithCookies(url: URL, from: NextResponse) {
  const res = NextResponse.redirect(url);
  from.cookies.getAll().forEach((c) => res.cookies.set(c));
  for (const h of ["Expires", "Pragma"]) {
    const v = from.headers.get(h);
    if (v) res.headers.set(h, v);
  }
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}

/**
 * next-intl's answer for a page. A creator's shared link (/az/@aysel, /az/@aysel/gozellik) keeps its
 * address in the browser and is served by the creator pages; the locale headers go along.
 */
function handlePage(request: NextRequest) {
  const response = handleI18n(request);
  const route = portfolioRoute(request.nextUrl.pathname);
  if (!route || response.headers.has("location")) return response;
  const headers = new Headers(response.headers);
  headers.delete("x-middleware-next");
  return NextResponse.rewrite(new URL(`${route}${request.nextUrl.search}`, request.url), { headers });
}

/**
 * PostHog's proxy (/ingest, a rewrite in next.config) forwards the browser's headers as they are. The
 * session cookies are ours: they must never leave for a third party.
 */
function withoutCookies(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.delete("cookie");
  headers.delete("authorization");
  return NextResponse.next({ request: { headers } });
}

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/ingest/")) return withoutCookies(request);

  // API routes: no locale prefix, only refresh the Supabase session cookie.
  // Auth for APIs is enforced in the route (requireUser/requireRole) → JSON 401/403, never redirects.
  if (request.nextUrl.pathname.startsWith("/api")) {
    return (await updateSession(request, () => NextResponse.next({ request }))).response;
  }

  // Pages: resolve locale (/az, /ru, /en), then refresh the session on that response.
  const { response, userId } = await updateSession(request, () => handlePage(request));
  if (response.headers.has("location")) return response; // next-intl redirect (e.g. / → /az)

  // Optimistic guards (cookie/JWT only). Roles are checked by RoleGate + API + RLS.
  const { pathname, search } = request.nextUrl;
  const { locale, path } = splitLocale(pathname);
  if (!locale) return response;

  if (!userId && isProtectedPath(path)) {
    const url = new URL(`/${locale}/login`, request.url);
    url.searchParams.set("next", `${pathname}${search}`);
    return redirectWithCookies(url, response);
  }
  if (userId && isGuestOnlyPath(path)) {
    const next = safeNext(request.nextUrl.searchParams.get("next"), `/${locale}/onboarding`);
    return redirectWithCookies(new URL(viaOnboarding(next, locale), request.url), response);
  }
  if (userId && isProtectedPath(path)) response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  // Skip Next internals and static files. /ingest (PostHog) passes only to lose its cookies, files included.
  // Portfolio links are listed apart: a handle may have a dot (/@aysel.mmd), which looks like a file.
  matcher: ["/((?!_next|_vercel|ingest|.*\\..*).*)", "/ingest/:path*", "/(@.*)", "/(az|ru|en)/(@.*)"],
};
