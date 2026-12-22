"use client";

import { useState } from "react";
import { MenuDotsIcon as MenuDotsBold } from "@solar-icons/react/bold/menu-dots";
import { MenuDotsIcon } from "@solar-icons/react/linear/menu-dots";
import { useChat, useShellPath } from "@/features/chat/chat-context";
import { Link } from "@/i18n/navigation";
import { useIsPhone } from "@/lib/use-is-phone";
import { useT } from "./i18n";
import { MoreSheet } from "./more-sheet";
import { formatNumber } from "./format";
import {
  APPLICATIONS,
  isActivePath,
  MESSAGES,
  MORE,
  MORE_WITH_CHAT,
  TABS,
  TABS_WITH_CHAT,
} from "./nav-items";
import { useUnreadNotifications, useUnseenApplications } from "./use-unseen";

/** Each tab fills its share of the 49px bar (`--tab-bar-h`, globals.css): icon over a 12px label. */
const tabClass =
  "tab-item press flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 text-xs leading-[14px] font-medium text-muted-foreground aria-[current=page]:text-foreground";

/**
 * Phone navigation (below 768px; hidden from `md` up, where the sidebar takes over): the main sections and
 * "Daha çox", which opens the rest in a bottom sheet. Switching tabs is instant; only the press scales.
 * z-30, so the full-screen DetailSheet covers it on detail pages.
 */
export function TabBar() {
  const { t } = useT();
  const isPhone = useIsPhone();
  const pathname = useShellPath();
  const chat = useChat();
  const tabs = chat ? TABS_WITH_CHAT : TABS;
  // Short-lived UI state: the sheet is open only while it is on screen.
  const [moreOpen, setMoreOpen] = useState(false);
  const unseen = useUnseenApplications();
  const unread = useUnreadNotifications();
  const moreActive = (chat ? MORE_WITH_CHAT : MORE).some((n) => isActivePath(pathname, n));

  return (
    <>
      <nav aria-label={t("nav.tabs")} className="tab-bar fixed inset-x-0 bottom-0 z-30 md:hidden">
        <div
          className="grid h-(--tab-bar-h)"
          style={{ gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))` }}
        >
          {tabs.map((n) => {
            const active = isActivePath(pathname, n);
            const count = n.to === APPLICATIONS.to ? unseen : n.to === MESSAGES.to ? (chat?.unread ?? 0) : 0;
            const Ico = active ? n.active : n.icon;
            return (
              <Link key={n.to} href={n.to} aria-current={active ? "page" : undefined} className={tabClass}>
                <span className="relative inline-flex">
                  <Ico className="size-6" />
                  {count > 0 && (
                    <span
                      aria-label={t(n.to === MESSAGES.to ? "nav.unreadMessages" : "nav.newApplications", {
                        count,
                      })}
                      className="absolute -top-1 left-[calc(100%-8px)] inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-[5px] text-xs leading-none font-semibold text-white tabular-nums ring-2 ring-card"
                    >
                      {formatNumber(count)}
                    </span>
                  )}
                </span>
                <span className="max-w-full truncate">{t(n.label)}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            aria-current={moreActive ? "page" : undefined}
            className={tabClass}
          >
            <span className="relative inline-flex">
              {moreActive ? <MenuDotsBold className="size-6" /> : <MenuDotsIcon className="size-6" />}
              {/* "Bildirişlər" lives in the sheet: a dot tells there is something unread in there. */}
              {unread > 0 && (
                <span
                  aria-label={t("nav.unreadNotifications", { count: unread })}
                  className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-destructive ring-2 ring-card"
                />
              )}
            </span>
            <span className="max-w-full truncate">{t("nav.more")}</span>
          </button>
        </div>
      </nav>
      {/* Phones only: resizing to desktop with the sheet open closes it. */}
      <MoreSheet open={moreOpen && isPhone} onOpenChange={setMoreOpen} />
    </>
  );
}
