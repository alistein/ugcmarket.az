"use client";

import { Link01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { AccountMenu, CreatorTabBar } from "@/components/shared/app-shell";
import { LanguageMenu } from "@/components/shared/language-menu";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { useMe } from "@/features/me/hooks";
import { Link } from "@/i18n/navigation";
import { portfolioPath } from "@/lib/portfolio";
import { cn } from "@/lib/utils";
import { useShareLink } from "../hooks";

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
    <header className={cn(PAGE, "relative z-10 flex items-center gap-2 pt-4 pb-2 lg:pt-7 short:pt-4")}>
      <Link href="/" className="group/logo shrink-0 text-xl whitespace-nowrap max-[24rem]:text-base">
        <Logo />
      </Link>
      <div className="ml-auto flex items-center gap-1.5">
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
      {/* Phones: creators keep the app's bottom bar on their own and on other creators' pages. */}
      {me?.role === "creator" && me.creator && <CreatorTabBar />}
    </header>
  );
}

/**
 * The link itself is the control: the address reads like a name card, the black part says what a click
 * does and turns green with a check once the link is copied. One button, so any part of it works.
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
  // Both labels sit in one cell: the button keeps its width while they swap.
  const label =
    "[grid-area:1/1] flex items-center justify-center gap-1.5 [transition:opacity_200ms_var(--ease-out),scale_200ms_var(--ease-out),filter_200ms_var(--ease-out)]";
  const off = "scale-95 opacity-0 blur-[2px]";
  return (
    <button
      type="button"
      onClick={copy}
      className={cn(
        "h-12 min-w-0 items-center rounded-full bg-card p-1 pl-4 text-sm shadow-(--shadow-raised) ring-1 ring-foreground/[0.05] outline-none [transition:scale_160ms_var(--ease-out)] focus-visible:ring-4 focus-visible:ring-ring/25 active:scale-[0.97] dark:ring-white/10",
        className,
      )}
    >
      <span className="mr-3 max-w-72 truncate text-muted-foreground">
        ugcmarket.az<span className="font-semibold text-foreground">{portfolioPath(handle, folder)}</span>
      </span>
      <span
        className={cn(
          "grid h-10 shrink-0 items-center rounded-full px-4 font-semibold text-background [transition:background-color_200ms_ease]",
          copied ? "bg-mint-ink" : "bg-foreground",
        )}
      >
        <span aria-hidden={copied} className={cn(label, copied && off)}>
          <HugeiconsIcon icon={Link01Icon} strokeWidth={2.25} className="size-4" />
          {t("copyLink")}
        </span>
        <span aria-hidden={!copied} aria-live="polite" className={cn(label, !copied && off)}>
          <HugeiconsIcon icon={Tick02Icon} strokeWidth={2.5} className="size-4" />
          {copied ? t("copied") : ""}
        </span>
      </span>
    </button>
  );
}
