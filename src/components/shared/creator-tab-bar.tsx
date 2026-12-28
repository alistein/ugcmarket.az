"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * The creator's bottom bar on phones (founders, 2026-12-28, like the iOS tab bar): one glass capsule with
 * Elanlar, Müraciət and Profil. The current one sits on a grey pill with a filled icon.
 * No motion between tabs (it's on every page), only press feedback. 62px tall, 12px above the home
 * indicator: pages leave room for it with `pb-28` on phones; the edit page's save bar sits above it.
 */
export function CreatorTabBar({
  onProfile: ownPage,
}: {
  /** A page of the creator's own that isn't under /me: their portfolio at /@handle. */
  onProfile?: boolean;
}) {
  const t = useTranslations("app");
  const pathname = usePathname();
  const tabs = [
    {
      href: "/campaigns",
      icon: "board",
      text: t("browseCampaigns"),
      label: t("browseCampaigns"),
      on: pathname === "/campaigns" || pathname.startsWith("/campaigns/"),
    },
    {
      href: "/me/applications",
      icon: "applications",
      text: t("tabApplications"),
      label: t("myApplications"),
      on: pathname === "/me/applications",
    },
    {
      href: "/me",
      icon: "profile",
      text: t("tabProfile"),
      label: t("myProfile"),
      on: ownPage || pathname === "/me" || pathname === "/me/profile",
    },
  ] as const;
  return (
    <nav
      aria-label={t("account")}
      className="pointer-events-none fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 flex justify-center sm:hidden"
    >
      <div className="pointer-events-auto flex rounded-full bg-card/80 px-2 py-1 shadow-(--shadow-float) ring-1 inset-shadow-[0_0_6px_var(--card)] ring-foreground/10 backdrop-blur-xl backdrop-saturate-150 [@media(prefers-reduced-transparency:reduce)]:bg-card">
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-label={tab.label}
            aria-current={tab.on ? "page" : undefined}
            className={cn(
              "group/tab relative isolate flex h-13.5 w-21.5 flex-col items-center justify-center rounded-full text-xs leading-3.5 font-medium text-foreground outline-none select-none [-webkit-touch-callout:none] [transition:scale_160ms_var(--ease-out)] active:scale-[0.97]",
              // Wider than its tab, so the pill nearly touches the capsule's ends.
              "before:absolute before:-inset-x-1 before:inset-y-0 before:-z-10 before:rounded-full focus-visible:before:ring-4 focus-visible:before:ring-ring/25",
              tab.on && "before:bg-foreground/[0.08]",
            )}
          >
            <TabIcon name={tab.icon} filled={tab.on} />
            <span aria-hidden>{tab.text}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

/** Drawn here because Hugeicons' free set has no filled icons. The filled one cuts its details out in white. */
function TabIcon({ name, filled }: { name: "board" | "applications" | "profile"; filled: boolean }) {
  const shape = filled ? "fill-current" : "fill-none";
  const detail = filled ? "stroke-card" : undefined;
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-7 shrink-0", !filled && "text-muted-foreground")}
    >
      {name === "board" && (
        <>
          <path
            className={shape}
            d="M3 11.99v2.51c0 3.3 0 4.95 1.03 5.97C5.05 21.5 6.7 21.5 10 21.5h4c3.3 0 4.95 0 5.97-1.03C21 19.45 21 17.8 21 14.5v-2.51c0-1.68 0-2.52-.36-3.25-.35-.73-1.02-1.24-2.34-2.28l-2-1.55C14.23 3.3 13.2 2.5 12 2.5s-2.23.8-4.3 2.41l-2 1.55C4.38 7.5 3.71 8.01 3.36 8.74 3 9.47 3 10.31 3 11.99Z"
          />
          <path className={detail} d="M12 14.6v3.1" />
        </>
      )}
      {name === "applications" && (
        <>
          <rect className={shape} x="3.75" y="2.9" width="16.5" height="18.2" rx="4.75" />
          <path className={detail} d="M8 8.3h8M8 12.1h8M8 15.9h5" />
        </>
      )}
      {name === "profile" && (
        <>
          <circle className={shape} cx="12" cy="12" r="9.25" strokeWidth={filled ? 0 : undefined} />
          {filled ? (
            <>
              <circle className="fill-card" cx="12" cy="9.1" r="2.9" stroke="none" />
              <path
                className="fill-card"
                stroke="none"
                d="M17.25 17.3c-1.2 1.55-3.1 2.45-5.25 2.45s-4.05-.9-5.25-2.45c.6-1.6 2.7-2.75 5.25-2.75s4.65 1.15 5.25 2.75Z"
              />
            </>
          ) : (
            <>
              <circle cx="12" cy="9.6" r="2.85" />
              <path d="M6.4 19.1c.85-2.3 3-3.7 5.6-3.7s4.75 1.4 5.6 3.7" />
            </>
          )}
        </>
      )}
    </svg>
  );
}
