"use client";

import { useLocale } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { useT } from "./i18n";

/**
 * Language choice in the dashboard (sidebar bottom, "Daha çox" sheet). `pill`: one segment per language.
 * `compact` (collapsed sidebar): one round button with the current code; a click moves to the next one.
 * Keeps the current path and query, like the main LanguageMenu.
 */
export function LanguageSwitch({ variant = "pill" }: { variant?: "pill" | "compact" }) {
  const { t } = useT();
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePathname();
  const locales = routing.locales;
  const switchTo = (l: Locale) => {
    if (l === locale) return;
    const query = Object.fromEntries(new URLSearchParams(window.location.search));
    router.replace({ pathname, query }, { locale: l });
  };

  if (variant === "compact") {
    const next = locales[(locales.indexOf(locale) + 1) % locales.length]!;
    return (
      <button
        type="button"
        onClick={() => switchTo(next)}
        aria-label={t("common.language")}
        title={t("common.language")}
        className="sb-btn sb-ico text-xs font-semibold uppercase"
      >
        {locale}
      </button>
    );
  }
  return (
    <div
      role="radiogroup"
      aria-label={t("common.language")}
      className="inline-flex rounded-full bg-muted p-[3px]"
    >
      {locales.map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={l === locale}
          onClick={() => switchTo(l)}
          className={cn(
            "relative inline-flex h-[26px] press items-center justify-center rounded-full px-2.5 text-xs font-semibold uppercase max-md:h-9 max-md:px-4",
            l === locale ? "bg-card text-foreground shadow-control" : "text-muted-foreground",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
