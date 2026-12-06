"use client";

import { useTranslations } from "next-intl";
import { formatDate, formatMoney } from "@/components/dashboard/format";
import { useT } from "@/components/dashboard/i18n";
import { StatusPill, statusTone } from "@/components/dashboard/status-pill";
import { cn } from "@/lib/utils";
import type { MyCampaign } from "../../hooks";
import { deadlineLeft, type RowStatus } from "./listing-lib";

/** Days left for a live listing (red from three days), "Bitib" after the deadline, else the date. */
export function DeadlineText({ listing: c }: { listing: MyCampaign }) {
  const { t, lang } = useT();
  const left = deadlineLeft(c);
  if (!c.deadline) return <>–</>;
  if (left === null)
    return <span className="whitespace-nowrap text-muted-foreground">{formatDate(c.deadline, lang)}</span>;
  return (
    <span
      title={formatDate(c.deadline, lang)}
      className={cn("whitespace-nowrap tabular-nums", left <= 3 && "font-medium text-destructive")}
    >
      {left < 0
        ? t("listings.ended")
        : left === 0
          ? t("listings.lastDay")
          : t("listings.daysLeft", { n: left })}
    </span>
  );
}

export function usePayLabel() {
  const tt = useTranslations("taxonomy.compensation");
  return (c: Pick<MyCampaign, "compensation_type" | "compensation_value">) =>
    c.compensation_type === "money" && c.compensation_value
      ? formatMoney(c.compensation_value)
      : tt.has(c.compensation_type as never)
        ? tt(c.compensation_type as never)
        : "–";
}

export function ListingStatusPill({ status, size }: { status: RowStatus; size?: "sm" | "md" }) {
  const { t } = useT();
  const tm = useTranslations("campaign.mine.status");
  return (
    <StatusPill size={size} tone={statusTone[status] ?? "secondary"}>
      {status === "archived" ? t("listings.archived") : tm(status)}
    </StatusPill>
  );
}
