"use client";

import { Logout2Icon } from "@solar-icons/react/linear/logout-2";
import { VideoFramePlayVerticalIcon } from "@solar-icons/react/linear/video-frame-play-vertical";
import { Button } from "@/components/ui/button";
import { useSignOut } from "@/features/auth/hooks";
import { useMyBrand } from "@/features/brands/hooks";
import { useChat, useShellPath } from "@/features/chat/chat-context";
import { useMe } from "@/features/me/hooks";
import { Link } from "@/i18n/navigation";
import { Avatar } from "./avatar";
import { BottomSheet } from "./bottom-sheet";
import { useT } from "./i18n";
import { LanguageSwitch } from "./language-switch";
import { formatNumber } from "./format";
import { isActivePath, MORE, MORE_WITH_CHAT, NOTIFICATIONS } from "./nav-items";
import { useUnreadNotifications } from "./use-unseen";

/** 48px rows; the pressed highlight bleeds 8px past the text edge. */
const rowClass =
  "-mx-2 flex h-12 items-center gap-3 rounded-xl px-2 font-medium text-foreground transition-colors duration-150 active:bg-muted";

/**
 * Phone "Daha çox" (tab bar): the sections that do not fit in the bar, the listing board, the language
 * and the brand with sign-out. Mirrors the sidebar's bottom. A row tap navigates and closes the sheet.
 */
export function MoreSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useT();
  const pathname = useShellPath();
  const chat = useChat();
  const { data: me } = useMe();
  const { data: brand } = useMyBrand(!!me?.brand);
  const signOut = useSignOut();
  const unread = useUnreadNotifications();
  const brandName = brand?.name ?? me?.brand?.name ?? "";
  const person = me?.full_name || me?.email || "";
  const close = () => onOpenChange(false);

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("nav.more")}
      footer={
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar name={person || "?"} size={32} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate leading-tight font-medium">{person}</span>
            {brandName && (
              <span className="truncate text-xs leading-tight text-muted-foreground">{brandName}</span>
            )}
          </span>
          <Button
            variant="outline"
            className="h-11 px-4"
            disabled={signOut.isPending}
            onClick={() => signOut.mutate()}
          >
            <Logout2Icon className="size-5" />
            {t("nav.signOut")}
          </Button>
        </div>
      }
    >
      <nav aria-label={t("nav.other")} className="tap-list flex flex-col">
        {(chat ? MORE_WITH_CHAT : MORE).map((n) => {
          const active = isActivePath(pathname, n);
          const Ico = active ? n.active : n.icon;
          return (
            <Link
              key={n.to}
              href={n.to}
              onClick={close}
              aria-current={active ? "page" : undefined}
              className={`${rowClass} aria-[current=page]:font-semibold`}
            >
              <Ico className="size-6 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">{t(n.label)}</span>
              {n.to === NOTIFICATIONS.to && unread > 0 && (
                <span
                  aria-label={t("nav.unreadNotifications", { count: unread })}
                  className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-[7px] text-xs font-semibold text-white tabular-nums"
                >
                  {formatNumber(unread)}
                </span>
              )}
            </Link>
          );
        })}
        <Link href="/campaigns" onClick={close} className={rowClass}>
          <VideoFramePlayVerticalIcon className="size-6 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate">{t("nav.board")}</span>
        </Link>
      </nav>
      <div className="flex h-12 items-center gap-3">
        <span className="min-w-0 flex-1 truncate font-medium">{t("common.language")}</span>
        <LanguageSwitch />
      </div>
    </BottomSheet>
  );
}
