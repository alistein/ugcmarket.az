import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { env } from "@/lib/env";
import { viaOnboarding } from "@/lib/auth-routes";
import {
  type ConfirmLink,
  confirmPage,
  isOwnForm,
  linkNext,
  parseConfirmLink,
} from "@/server/auth/confirm-link";
import { authRedirect, localeOf, loginWithError } from "@/server/auth/redirects";
import { createUserClient } from "@/server/db/supabase";

/**
 * Fallback link in auth emails (the code is the primary path). Works across devices because it
 * verifies a token_hash instead of a PKCE code. Opening it only shows a page with one button: mail
 * scanners follow links, and the token (shared with the code) works once.
 */
export async function GET(request: Request) {
  await connection();
  const params = new URL(request.url).searchParams;
  const locale = localeOf(request, linkNext(params));
  const link = parseConfirmLink(params);
  if (!link) return loginWithError(locale, "link_invalid");

  const t = await getTranslations({ locale, namespace: "auth.confirmLink" });
  const other = await signedInEmail(link);
  return confirmPage(link, locale, {
    title: t(
      link.type === "recovery"
        ? "titleRecovery"
        : link.type === "email_change"
          ? "titleEmailChange"
          : "title",
    ),
    body: other ? t("switch", { email: other }) : t("body"),
    button: t("continue"),
  });
}

/** The button. Recovery → set-new-password step; everything else → onboarding, then `next`. */
export async function POST(request: Request) {
  await connection();
  const form = await request.formData().catch(() => null);
  const params = new URLSearchParams();
  form?.forEach((value, key) => {
    if (typeof value === "string") params.set(key, value);
  });
  const locale = localeOf(request, linkNext(params));
  const link = parseConfirmLink(params);
  if (!link || !isOwnForm(request, env.siteUrl)) return loginWithError(locale, "link_invalid", 303);

  const supabase = await createUserClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash: link.token_hash, type: link.type });
  if (error) return loginWithError(locale, "link_expired", 303);

  if (link.type === "recovery") return authRedirect(`/${locale}/reset-password?step=update`, 303);
  return authRedirect(viaOnboarding(link.next || `/${locale}/onboarding`, locale), 303);
}

/** Someone is already signed in here: a sign-in link may switch the account, so the page says so first. */
async function signedInEmail(link: ConfirmLink): Promise<string | null> {
  if (link.type === "email_change") return null;
  try {
    const { data } = await (await createUserClient()).auth.getClaims();
    return (data?.claims?.email as string | undefined) ?? null;
  } catch {
    return null;
  }
}
