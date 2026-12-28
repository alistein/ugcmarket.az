"use client";

import { Copy01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { AccountMenu } from "@/components/shared/app-shell";
import { CreatorTabBar } from "@/components/shared/creator-tab-bar";
import { LanguageMenu } from "@/components/shared/language-menu";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CreatorChatProvider } from "@/features/chat/creator-chat-provider";
import { useMe } from "@/features/me/hooks";
import { Link } from "@/i18n/navigation";
import { portfolioPath } from "@/lib/portfolio";
import { cn } from "@/lib/utils";
import { ownsPage, useShareLink } from "../hooks";

/** The same side margins for the nav and the page under it. */
export const PAGE = "mx-auto w-full max-w-[90rem] px-5 lg:px-10 xl:px-16";

/** Logo, language and the page's link. On phones the link is shared from the bottom bar instead. */
export function PortfolioNav({
  handle,
  title,
  children,
}: {
  handle: string;
  title: string;
  /** The owner's switch between editing and the brand's view. */
  children?: React.ReactNode;
}) {
  const t = useTranslations("creator.public");
  const { data: me, isPending } = useMe();
  return (
    // Public pages have no layout with the chat above them: the menu and the tab bar need it from here.
    <CreatorChatProvider>
      <header className={cn(PAGE, "relative z-10 flex items-center gap-2 pt-4 pb-2 lg:pt-7 short:pt-4")}>
        <Link href="/" className="group/logo shrink-0 text-xl whitespace-nowrap max-[24rem]:text-base">
          <Logo />
        </Link>
        <div className="ml-auto flex items-center gap-1.5 lg:pl-4">
          {children}
          <LanguageMenu />
          {!me && !isPending && (
            <Button size="sm" variant="ghost" nativeButton={false} render={<Link href="/login" />}>
              {t("login")}
            </Button>
          )}
          <CopyLink handle={handle} title={title} className="ml-1.5 hidden lg:flex" />
          {me && <AccountMenu />}
        </div>
      </header>
      {/* Phones: creators keep the app's bottom bar on their own and on other creators' pages. Outside the
        header: inside its own layer (z-10) the bar's glass has nothing to blur. */}
      {me?.role === "creator" && me.creator && <CreatorTabBar onProfile={ownsPage(me, handle)} />}
    </CreatorChatProvider>
  );
}

/**
 * The link itself is the control (founders, 2026-12-28: clean, one shape): the address in one light pill,
 * and the whole pill answers "Kopyalandı" once it is copied. The tooltip says what a click does.
 */
export function CopyLink({
  handle,
  folder,
  title,
  className,
}: {
  handle: string;
  folder?: string;
  title: string;
  className?: string;
}) {
  const t = useTranslations("portfolio");
  const { copied, copy } = useShareLink({ handle, folder, title });
  const address = `ugcmarket.az${portfolioPath(handle, folder)}`;
  // Both states sit in one cell: the pill keeps its width while they swap.
  const layer =
    "[grid-area:1/1] flex min-w-0 items-center justify-center gap-2 [transition:opacity_200ms_var(--ease-out),scale_200ms_var(--ease-out)]";
  const off = "scale-95 opacity-0";
  return (
    <Tooltip>
      <TooltipTrigger
        render={<button type="button" />}
        onClick={copy}
        aria-label={`${t("copyLink")}: ${address}`}
        className={cn(
          "h-11 max-w-88 min-w-0 press items-center rounded-full bg-card/80 px-4 text-sm font-medium shadow-(--shadow-soft) backdrop-blur-md outline-none hover:bg-card focus-visible:ring-4 focus-visible:ring-ring/25",
          className,
        )}
      >
        <span className="grid min-w-0">
          <span className={cn(layer, copied && off)}>
            <span className="truncate">{address}</span>
            <HugeiconsIcon
              icon={Copy01Icon}
              strokeWidth={2}
              className="size-4 shrink-0 text-muted-foreground"
            />
          </span>
          <span aria-live="polite" className={cn(layer, "text-mint-ink", !copied && off)}>
            <HugeiconsIcon icon={Tick02Icon} strokeWidth={2.5} className="size-4 shrink-0" />
            {copied ? t("copied") : ""}
          </span>
        </span>
      </TooltipTrigger>
      <TooltipContent side="bottom">{t("copyLink")}</TooltipContent>
    </Tooltip>
  );
}
