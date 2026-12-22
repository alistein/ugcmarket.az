import type { ComponentType } from "react";
import type { IconProps } from "@solar-icons/react/lib/types";
import { BellIcon as BellBold } from "@solar-icons/react/bold/bell";
import { InboxLineIcon as InboxLineBold } from "@solar-icons/react/bold/inbox-line";
import { ChatRoundLineIcon as ChatRoundLineBold } from "@solar-icons/react/bold/chat-round-line";
import { DocumentTextIcon as DocumentTextBold } from "@solar-icons/react/bold/document-text";
import { SettingsIcon as SettingsBold } from "@solar-icons/react/bold/settings";
import { ShopIcon as ShopBold } from "@solar-icons/react/bold/shop";
import { UsersGroupRoundedIcon as UsersGroupRoundedBold } from "@solar-icons/react/bold/users-group-rounded";
import { WidgetIcon as WidgetBold } from "@solar-icons/react/bold/widget";
import { BellIcon } from "@solar-icons/react/linear/bell";
import { ChatRoundLineIcon } from "@solar-icons/react/linear/chat-round-line";
import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { InboxLineIcon } from "@solar-icons/react/linear/inbox-line";
import { SettingsIcon } from "@solar-icons/react/linear/settings";
import { ShopIcon } from "@solar-icons/react/linear/shop";
import { UsersGroupRoundedIcon } from "@solar-icons/react/linear/users-group-rounded";
import { WidgetIcon } from "@solar-icons/react/linear/widget";
import type { TKey } from "./i18n";

export type NavIcon = ComponentType<IconProps>;
export type NavItem = {
  /** Path without the locale (`Link` from `@/i18n/navigation` adds it). */
  to: string;
  label: TKey;
  icon: NavIcon;
  /** Bold twin for the current page. */
  active: NavIcon;
  /** Other path prefixes that belong to this section. */
  also?: string[];
};

/**
 * Brand dashboard sections (spec "UGCMarket Brand Dashboard", wiki `decisions/brand-dashboard`).
 */
export const HOME: NavItem = { to: "/brand", label: "nav.home", icon: WidgetIcon, active: WidgetBold };
export const LISTINGS: NavItem = {
  to: "/brand/campaigns",
  label: "nav.listings",
  icon: DocumentTextIcon,
  active: DocumentTextBold,
};
export const APPLICATIONS: NavItem = {
  to: "/brand/applications",
  label: "nav.applications",
  icon: InboxLineIcon,
  active: InboxLineBold,
};
/** Chat with creators. Shown only where there is a chat (features/chat/chat-context.tsx). */
export const MESSAGES: NavItem = {
  to: "/brand/messages",
  label: "nav.messages",
  icon: ChatRoundLineIcon,
  active: ChatRoundLineBold,
};
export const NOTIFICATIONS: NavItem = {
  to: "/brand/notifications",
  label: "nav.notifications",
  icon: BellIcon,
  active: BellBold,
};
export const TEAM: NavItem = {
  to: "/brand/team",
  label: "nav.team",
  icon: UsersGroupRoundedIcon,
  active: UsersGroupRoundedBold,
};
export const PROFILE: NavItem = {
  to: "/brand/profile",
  label: "nav.profile",
  icon: ShopIcon,
  active: ShopBold,
};
export const SETTINGS: NavItem = {
  to: "/brand/settings",
  label: "nav.settings",
  icon: SettingsIcon,
  active: SettingsBold,
};

/** The sidebar's top, in order. */
export const NAV: NavItem[] = [HOME, LISTINGS, APPLICATIONS, NOTIFICATIONS, TEAM, PROFILE, SETTINGS];

/** Phone tab bar: up to four sections, then "Daha çox". */
export const TABS: NavItem[] = [HOME, LISTINGS, APPLICATIONS, TEAM];

/** Phone "Daha çox" sheet: sections that do not fit in the bar. */
export const MORE: NavItem[] = [NOTIFICATIONS, PROFILE, SETTINGS];

/** The three lists above with "Mesajlar" in them: next to Müraciətlər; on phones Komanda makes room for it. */
export const NAV_WITH_CHAT = NAV.flatMap((n) => (n === APPLICATIONS ? [n, MESSAGES] : [n]));
export const TABS_WITH_CHAT = [HOME, LISTINGS, APPLICATIONS, MESSAGES];
export const MORE_WITH_CHAT = [NOTIFICATIONS, TEAM, PROFILE, SETTINGS];

/** Active for the section and its detail pages. `/brand` itself only matches exactly. */
export function isActivePath(pathname: string, item: NavItem): boolean {
  const under = (p: string) => pathname === p || pathname.startsWith(`${p}/`);
  if (item.also?.some(under)) return true;
  return item.to === "/brand" ? pathname === "/brand" : under(item.to);
}
