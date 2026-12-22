"use client";

import { Suspense, useLayoutEffect, useSyncExternalStore, type ReactNode } from "react";
import { Logout2Icon } from "@solar-icons/react/linear/logout-2";
import { SidebarMinimalisticIcon } from "@solar-icons/react/linear/sidebar-minimalistic";
import { VideoFramePlayVerticalIcon } from "@solar-icons/react/linear/video-frame-play-vertical";
import { AppShell } from "@/components/shared/app-shell";
import { Logo } from "@/components/shared/logo";
import { useSignOut } from "@/features/auth/hooks";
import { useMyBrand } from "@/features/brands/hooks";
import { useChat, useShellPath } from "@/features/chat/chat-context";
import { useMe } from "@/features/me/hooks";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { Avatar } from "./avatar";
import { useT } from "./i18n";
import { LanguageSwitch } from "./language-switch";
import { formatNumber } from "./format";
import {
  APPLICATIONS,
  isActivePath,
  MESSAGES,
  NAV,
  NAV_WITH_CHAT,
  type NavItem,
  NOTIFICATIONS,
} from "./nav-items";
import { useUnreadNotifications, useUnseenApplications } from "./use-unseen";
import { TabBar } from "./tab-bar";

const STORAGE_KEY = "brand.sidebar.collapsed";
const listeners = new Set<() => void>();

/** Persisted UI preference (per browser), not server or URL state. The server always renders it open. */
function useCollapsed(): [boolean, () => void] {
  const collapsed = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => {
      try {
        return localStorage.getItem(STORAGE_KEY) === "1";
      } catch {
        return false;
      }
    },
    () => false,
  );
  const toggle = () => {
    try {
      localStorage.setItem(STORAGE_KEY, collapsed ? "0" : "1");
    } catch {
      // Private mode: the sidebar stays open.
    }
    listeners.forEach((l) => l());
  };
  return [collapsed, toggle];
}

const navItemClass =
  "sb-nav flex h-9 items-center gap-2.5 rounded-[10px] px-2.5 font-medium text-muted-foreground aria-[current=page]:bg-sidebar-accent aria-[current=page]:font-semibold aria-[current=page]:text-foreground";

/**
 * The brand dashboard frame, a copy of the admin panel's shell: sidebar + main column from 768px, main
 * column + bottom tab bar on phones. Both navs are in the DOM and switched by CSS (`max-md:hidden` /
 * `md:hidden`), so a rotation or resize never re-mounts the page. Page changes inside it never animate.
 *
 * `.dashboard` carries the admin look (canvas, light shadows, 14px body; globals.css). The same values are
 * set on <html data-dashboard> while the shell is on screen, so sheets, menus and dialogs, which render
 * in a portal outside this element, match. An effect, because Next keeps visited pages mounted but
 * hidden: their effects are cleaned up, so the attribute never leaks to a public page.
 *
 * A brand account that has not created its brand yet gets the plain header frame (setup flow).
 *
 * `bleed`: from 768px the page gets the whole main column, edge to edge (Mesajlar). Phones keep their padding.
 */
export function DashboardShell({ children, bleed = false }: { children: ReactNode; bleed?: boolean }) {
  const { data: me } = useMe();
  const noBrand = !!me && me.role === "brand" && !me.brand;

  useLayoutEffect(() => {
    if (noBrand) return;
    document.documentElement.dataset.dashboard = "";
    return () => {
      delete document.documentElement.dataset.dashboard;
    };
  }, [noBrand]);

  if (noBrand) return <AppShell>{children}</AppShell>;
  return (
    <div className="dashboard flex min-h-dvh bg-canvas text-foreground">
      {/* Both navs read the pathname → Suspense (AGENTS.md rule 10); the shell is also a loading fallback. */}
      <Suspense fallback={<aside className="sb h-dvh shrink-0 max-md:hidden" />}>
        <Sidebar />
      </Suspense>
      <main
        className={cn(
          "min-w-0 flex-1 px-8 pt-[max(1.75rem,env(safe-area-inset-top))] pb-[max(1.75rem,env(safe-area-inset-bottom))] max-md:pt-[calc(1.25rem+env(safe-area-inset-top))] max-md:pr-[max(1rem,env(safe-area-inset-right))] max-md:pb-[calc(var(--tab-bar-h)+env(safe-area-inset-bottom)+1.5rem)] max-md:pl-[max(1rem,env(safe-area-inset-left))]",
          bleed && "md:p-0",
        )}
      >
        <div className={cn("flex flex-col gap-5 max-md:gap-4", !bleed && "max-w-[1240px]")}>{children}</div>
      </main>
      <Suspense fallback={null}>
        <TabBar />
      </Suspense>
    </div>
  );
}

function Sidebar() {
  const { t } = useT();
  const [collapsed, toggle] = useCollapsed();
  const pathname = useShellPath();
  const chat = useChat();
  const { data: me } = useMe();
  const { data: brand } = useMyBrand(!!me?.brand);
  const signOut = useSignOut();
  // The brand (an entity) heads the sidebar; the person signed in sits at the bottom.
  const brandName = brand?.name ?? me?.brand?.name ?? "";
  const person = me?.full_name || me?.email || "";
  const unseen = useUnseenApplications();
  const unread = useUnreadNotifications();

  const item = (n: NavItem) => {
    const badge =
      n.to === APPLICATIONS.to
        ? unseen && { count: unseen, label: t("nav.newApplications", { count: unseen }) }
        : n.to === NOTIFICATIONS.to
          ? unread && { count: unread, label: t("nav.unreadNotifications", { count: unread }) }
          : n.to === MESSAGES.to
            ? chat?.unread && {
                count: chat.unread,
                label: t("nav.unreadMessages", { count: chat.unread }),
              }
            : 0;
    const active = isActivePath(pathname, n);
    const Ico = active ? n.active : n.icon;
    return (
      <Link key={n.to} href={n.to} aria-current={active ? "page" : undefined} className={navItemClass}>
        <span className="sb-ico">
          <Ico />
        </span>
        <span className="sb-label sb-hide">{t(n.label)}</span>
        {badge ? (
          <span
            aria-label={badge.label}
            className="sb-hide ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-[7px] text-xs font-semibold text-white tabular-nums"
          >
            {formatNumber(badge.count)}
          </span>
        ) : null}
      </Link>
    );
  };

  return (
    <aside
      data-collapsed={collapsed || undefined}
      className="sb sticky top-0 flex h-dvh shrink-0 flex-col gap-5 overflow-visible max-md:hidden"
    >
      <div className="sb-head flex items-center justify-between gap-2">
        {/* The dashboard belongs to the brand: its logo and name head the sidebar (ours only until it loads). */}
        <Link
          href="/brand"
          title={brandName || undefined}
          className="group/logo flex h-9 min-w-0 items-center gap-2.5 px-1.5 text-[15px] whitespace-nowrap"
        >
          {brandName ? (
            <>
              <Avatar name={brandName} kind="brand" size={32} src={brand?.logo_url} className="shrink-0" />
              <span className="sb-hide min-w-0 truncate font-semibold tracking-[-0.01em]">{brandName}</span>
            </>
          ) : (
            <Logo markOnly={collapsed} />
          )}
        </Link>
        <button
          type="button"
          onClick={toggle}
          aria-label={t("nav.toggleSidebar")}
          aria-expanded={!collapsed}
          title={t("nav.sidebar")}
          className="sb-btn sb-ico"
        >
          <SidebarMinimalisticIcon className="size-[18px]" />
        </button>
      </div>

      <nav aria-label={t("nav.sections")} className="flex flex-col gap-0.5">
        {(chat ? NAV_WITH_CHAT : NAV).map(item)}
      </nav>

      <div className="flex-1" />

      <nav aria-label={t("nav.other")} className="flex flex-col gap-0.5">
        {/* The public listing board: outside the dashboard, so never "current". */}
        <Link href="/campaigns" className={navItemClass}>
          <span className="sb-ico">
            <VideoFramePlayVerticalIcon />
          </span>
          <span className="sb-label sb-hide">{t("nav.board")}</span>
        </Link>
      </nav>

      <div className={cn("flex", collapsed ? "justify-center" : "px-1.5")}>
        <LanguageSwitch variant={collapsed ? "compact" : "pill"} />
      </div>

      <div className="sb-user flex items-center gap-2.5 pr-0.5 pl-1.5">
        <Avatar name={person || "?"} size={32} />
        <span className="sb-hide flex min-w-0 flex-1 flex-col">
          <span className="truncate leading-tight font-medium">{person}</span>
          {me?.full_name && me.email && (
            <span className="truncate text-xs leading-tight text-muted-foreground">{me.email}</span>
          )}
        </span>
        <button
          type="button"
          onClick={() => signOut.mutate()}
          disabled={signOut.isPending}
          aria-label={t("nav.signOut")}
          title={t("nav.signOut")}
          className="sb-hide inline-flex size-9 shrink-0 press items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Logout2Icon className="size-5" />
        </button>
      </div>
    </aside>
  );
}
