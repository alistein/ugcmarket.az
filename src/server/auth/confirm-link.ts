import "server-only";
import type { EmailOtpType } from "@supabase/supabase-js";
import type { Locale } from "@/i18n/routing";
import { safeNext } from "@/lib/auth-routes";

/**
 * The link in auth e-mails (/api/auth/confirm). Mail scanners open links, so opening it must not use the
 * one-time token: GET answers with the small page below, and only its button (a POST) verifies.
 */

const TYPES: EmailOtpType[] = ["email", "signup", "magiclink", "recovery", "email_change"];

export type ConfirmLink = {
  token_hash: string;
  type: EmailOtpType;
  /** Validated same-origin path, or "" when the link carries none (older e-mails, recovery). */
  next: string;
};

/**
 * Where the person was going. Templates pass Supabase's {{ .RedirectTo }} as `redirect_to`: our callback
 * URL with `?next=` inside. Only that `next` is used, never the URL itself, and safeNext keeps it on our
 * site, so an edited link cannot send anyone elsewhere.
 */
export function linkNext(params: URLSearchParams): string {
  let next = params.get("next");
  const redirectTo = params.get("redirect_to");
  if (!next && redirectTo) {
    try {
      next = new URL(redirectTo).searchParams.get("next");
    } catch {
      // Not a URL: treat as a link without a destination.
    }
  }
  return safeNext(next, "");
}

/** The link's parameters (query of the e-mail link, or the page's form), or null when it is not valid. */
export function parseConfirmLink(params: URLSearchParams): ConfirmLink | null {
  const token_hash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;
  if (!token_hash || token_hash.length > 512 || !type || !TYPES.includes(type)) return null;
  return { token_hash, type, next: linkNext(params) };
}

/**
 * Login CSRF guard: another site must not be able to post its own token here and sign the visitor in to
 * an account it controls. Browsers set these headers themselves; a page cannot forge them. The host is
 * compared with what the browser asked for, not `request.url` (the internal address behind the proxy).
 */
export function isOwnForm(request: Request, siteUrl: string): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const { host } = new URL(origin);
    return [
      request.headers.get("x-forwarded-host"),
      request.headers.get("host"),
      new URL(siteUrl).host,
    ].includes(host);
  } catch {
    return false; // "null"
  }
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export type ConfirmPageText = { title: string; body: string; button: string };

/**
 * A plain page from the route itself, not an app page: the address holds the one-time token, and here no
 * app code runs, so PostHog never sees it. The referrer policy sends only the origin onwards (with
 * "no-referrer" the browser would post `Origin: null` and isOwnForm could not tell our form).
 */
export function confirmPage(link: ConfirmLink, locale: Locale, text: ConfirmPageText) {
  const nonce = crypto.randomUUID();
  const field = (name: string, value: string) =>
    `<input type="hidden" name="${name}" value="${escapeHtml(value)}">`;
  const html = `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(text.title)} · UGCMarket</title>
<style nonce="${nonce}">
*{box-sizing:border-box}
body{margin:0;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:24px;background:oklch(0.99 0.004 75);color:oklch(0.2 0.012 50);font-family:-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;-webkit-text-size-adjust:100%}
main{width:100%;max-width:26rem;text-align:center}
.logo{margin:0 0 40px;font-size:20px;font-weight:600;letter-spacing:-.03em}
.logo span{color:oklch(0.59 0.2 32)}
h1{margin:0;font-size:32px;line-height:1.15;font-weight:600;letter-spacing:-.035em;text-wrap:balance}
.body{margin:10px 0 0;font-size:14px;line-height:1.5;color:#57534e;overflow-wrap:anywhere}
button{width:100%;height:44px;margin-top:32px;border:0;border-radius:12px;background:oklch(0.59 0.2 32);color:#fff;font-family:inherit;font-size:15px;font-weight:500;cursor:pointer;touch-action:manipulation}
button:focus-visible{outline:3px solid oklch(0.59 0.2 32 / .35);outline-offset:2px}
button:disabled{opacity:.5}
</style>
</head>
<body>
<main>
<p class="logo">ugc<span>market</span></p>
<h1>${escapeHtml(text.title)}</h1>
<p class="body">${escapeHtml(text.body)}</p>
<form method="post" action="/api/auth/confirm">
${field("token_hash", link.token_hash)}
${field("type", link.type)}
${field("next", link.next)}
<button type="submit">${escapeHtml(text.button)}</button>
</form>
</main>
<script nonce="${nonce}">
// A double tap would post the token twice and show the second, failed answer.
document.forms[0].addEventListener("submit",function(){var b=this.querySelector("button");setTimeout(function(){b.disabled=true})});
addEventListener("pageshow",function(){document.querySelector("button").disabled=false});
</script>
</body>
</html>`;
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "strict-origin",
      "X-Robots-Tag": "noindex",
      "X-Frame-Options": "DENY",
      "Content-Security-Policy": `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`,
    },
  });
}
