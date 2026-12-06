"use client";

import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";

/**
 * Text for the dashboard components (ported from the admin panel, which has its own `t()`).
 * Same call shape as there: `const { t, lang } = useT(); t("common.clear")`, backed by next-intl's
 * `dashboard` namespace in messages/*.json. `lang` goes to the helpers in ./format.
 */
export function useT() {
  const t = useTranslations("dashboard");
  const lang = useLocale() as Locale;
  return { t, lang };
}

/** Every key under `dashboard.*`, e.g. "nav.home" | "common.clear". */
export type TKey = Parameters<ReturnType<typeof useTranslations<"dashboard">>>[0];
