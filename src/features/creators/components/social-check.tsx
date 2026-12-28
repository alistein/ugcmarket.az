"use client";

import { AlertCircleIcon, RefreshIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { type MyCreator, socialNumbers, useRefreshSocialStats } from "../hooks";

/** Checked and nothing came back (not found, private, or the providers failed). */
function socialFailed(c: MyCreator, s: MyCreator["creator_socials"][number]) {
  return (
    !socialNumbers(c, s).checked &&
    !!c.creator_social_stats?.some(
      (x) => x.network === s.network && x.handle.toLowerCase() === s.handle.toLowerCase() && !x.fetched_at,
    )
  );
}

/** "@handle hesabını tapa bilmədik · Düzəlt" for each account the check couldn't find. */
export function SocialProblems({ creator: c, className }: { creator: MyCreator; className?: string }) {
  const t = useTranslations("creator.dashboard");
  const failed = c.creator_socials.filter((s) => socialFailed(c, s));
  if (!failed.length) return null;
  return (
    <div className={cn("grid gap-1 text-sm", className)}>
      {failed.map((s) => (
        <p
          key={s.network}
          className="flex flex-wrap items-center gap-x-1.5 text-destructive max-lg:justify-center"
        >
          <HugeiconsIcon icon={AlertCircleIcon} strokeWidth={2} className="size-3.5" />
          {t("socialNotFound", { handle: s.handle })}
          <Link href="/me/profile#socials" className="font-medium underline underline-offset-4">
            {t("socialFix")}
          </Link>
        </p>
      ))}
    </div>
  );
}

/**
 * The creator's own followers figure (`children`): opens a small menu with the last check and a refresh of
 * all their Instagram numbers, videos included. `className` styles the trigger.
 */
export function FollowersMenu({
  creator: c,
  children,
  className,
}: {
  creator: MyCreator;
  children: React.ReactNode;
  className?: string;
}) {
  const t = useTranslations("creator.dashboard");
  const te = useTranslations();
  const refresh = useRefreshSocialStats();
  const checkedAt = c.creator_social_stats
    ?.map((s) => s.fetched_at)
    .filter((d): d is string => !!d)
    .sort()
    .at(-1);
  // Fixed dd.mm.yyyy hh:mm: Intl has thin Azerbaijani date data ("2026 M11 12").
  const when = checkedAt ? formatDateTime(new Date(checkedAt)) : null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={cn("outline-none", className)}>
        {children}
        <HugeiconsIcon
          icon={RefreshIcon}
          strokeWidth={2}
          className={cn("size-3.5 shrink-0 text-muted-foreground", refresh.isPending && "animate-spin")}
        />
      </DropdownMenuTrigger>
      {/* Below the label that stands under the figure. */}
      <DropdownMenuContent align="start" sideOffset={30} className="w-72 p-1.5">
        <div className="px-3 pt-2 pb-2.5 text-xs text-muted-foreground">
          <p className="text-pretty">{t("statsRefreshHint")}</p>
          <p className="mt-1.5 tabular-nums">{when ? `${t("statsLastRun")}: ${when}` : t("statsNeverRun")}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={refresh.isPending}
          onClick={() =>
            refresh.mutate(undefined, {
              onSuccess: () => toast.success(t("statsRefreshed")),
              onError: (e) => {
                const key = e instanceof ApiClientError ? e.message : "errors.unknown";
                toast.error(te.has(key as never) ? te(key as never) : te("errors.unknown"));
              },
            })
          }
        >
          <HugeiconsIcon icon={RefreshIcon} strokeWidth={2} />
          {refresh.isPending ? t("statsRefreshing") : t("statsRefresh")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function formatDateTime(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
