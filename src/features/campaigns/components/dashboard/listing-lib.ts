import { daysLeft } from "../listing-card";
import type { MyCampaign } from "../../hooks";

/** What the Status column and filter show: the listing's status, or "archived" once it is put away. */
export const ROW_STATUSES = [
  "published",
  "pending_review",
  "paused",
  "draft",
  "rejected",
  "closed",
  "archived",
] as const;
export type RowStatus = (typeof ROW_STATUSES)[number];
export const rowStatus = (c: Pick<MyCampaign, "status" | "archived_at">): RowStatus =>
  c.archived_at ? "archived" : c.status;

/** Payment filter: product and service are barter in the product (schemas/common). */
export const PAY_KINDS = ["money", "barter", "bid"] as const;
export type PayKind = (typeof PAY_KINDS)[number];
export const payKind = (c: Pick<MyCampaign, "compensation_type">): PayKind | null =>
  c.compensation_type === "money"
    ? "money"
    : c.compensation_type === "bid"
      ? "bid"
      : c.compensation_type === "unpaid"
        ? null
        : "barter";

export const applicationsOf = (c: Pick<MyCampaign, "applications">) => c.applications[0]?.count ?? 0;

/**
 * Days until the deadline for a listing creators can still see (live or paused): 0 on the last day,
 * negative once it passed. null for every other status (the deadline is then just a date).
 */
export function deadlineLeft(c: Pick<MyCampaign, "status" | "deadline" | "archived_at">): number | null {
  if (c.archived_at || !c.deadline) return null;
  if (c.status !== "published" && c.status !== "paused") return null;
  return daysLeft(c.deadline);
}
