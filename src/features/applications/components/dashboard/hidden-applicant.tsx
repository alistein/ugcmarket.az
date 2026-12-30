"use client";

import { EyeClosedIcon } from "@solar-icons/react/linear/eye-closed";
import { useTranslations } from "next-intl";
import { formatDate } from "@/components/dashboard/format";
import { useT } from "@/components/dashboard/i18n";
import { cn } from "@/lib/utils";
import type { HiddenReason } from "@/schemas";
import type { BrandApplication } from "../../hooks";

/**
 * A creator the brand did not accept, once the listing is over (founders, 2026-12-30): a blurred row with the
 * reason over it. It opens nothing. The shapes behind are drawn, not the creator blurred: the server sends no
 * name, photo or numbers for these rows.
 */
export function HiddenApplicant({
  application: a,
  reason,
  withListing = false,
  className,
}: {
  application: Pick<BrandApplication, "campaign" | "created_at">;
  reason: HiddenReason;
  /** Which listing it was, where rows of several listings stand together. */
  withListing?: boolean;
  className?: string;
}) {
  const { t, lang } = useT();
  const tm = useTranslations("campaign.mine");
  return (
    <div className={cn("relative isolate overflow-hidden", className)}>
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 flex items-center gap-4 px-[inherit] blur-[6px] max-md:gap-3"
      >
        <span className="size-11 shrink-0 rounded-full bg-foreground/12" />
        <span className="flex flex-1 flex-col gap-2.5">
          <span className="h-3.5 w-2/5 rounded-full bg-foreground/8" />
          <span className="h-3 w-3/5 rounded-full bg-foreground/6" />
        </span>
        <span className="h-8 w-20 shrink-0 rounded-full bg-foreground/8" />
      </div>
      <div className="flex min-h-11 flex-col items-center justify-center gap-0.5 text-center">
        <p className="m-0 font-medium text-balance">
          <EyeClosedIcon
            aria-hidden="true"
            className="mr-2 inline size-4 align-[-0.2em] text-muted-foreground"
          />
          {t(`applications.hidden.${reason}`)}
        </p>
        <p className="m-0 text-[13px] text-pretty [overflow-wrap:anywhere] text-muted-foreground">
          {withListing && `${a.campaign.title ?? tm("untitled")} · `}
          <span className="whitespace-nowrap tabular-nums">{formatDate(a.created_at, lang)}</span>
        </p>
      </div>
    </div>
  );
}
