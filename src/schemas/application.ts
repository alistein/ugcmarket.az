import { z } from "zod";
import { blankToNull } from "./common";

/** A creator under the listing's requirements must write at least this much to the brand. */
export const APPLICATION_NOTE_MIN = 20;

export const ApplicationInput = z.object({
  message: z.string().max(500).optional(),
  /** The creator's price on a "bid" listing (required there, ignored elsewhere; the service checks). */
  bid_amount: z.preprocess(
    blankToNull,
    z.coerce
      .number({ error: "validation.number" })
      .positive("validation.amount")
      .max(1_000_000, "validation.number")
      .nullable()
      .optional(),
  ),
});
export type ApplicationInput = z.infer<typeof ApplicationInput>;

/**
 * What the brand's team decided about an application (brand dashboard, wiki decisions/brand-dashboard D3).
 * New, shortlisted and contacted are the team's private bookkeeping. Accepted and declined are results:
 * the creator sees them and gets one e-mail each (spec "Application results for creators", D1, D2).
 */
export const BRAND_APPLICATION_STATUSES = [
  "new",
  "shortlisted",
  "contacted",
  "accepted",
  "declined",
] as const;
export const BrandApplicationStatus = z.enum(BRAND_APPLICATION_STATUSES);
export type BrandApplicationStatus = z.infer<typeof BrandApplicationStatus>;

export const BRAND_NOTE_MAX = 1000;

/** The two statuses the creator is told about. */
export const APPLICATION_RESULTS = ["accepted", "declined"] as const;
export type ApplicationResult = (typeof APPLICATION_RESULTS)[number];
export const isApplicationResult = (s: string): s is ApplicationResult =>
  (APPLICATION_RESULTS as readonly string[]).includes(s);

/** Why the brand declined, picked from a list (D3). "other" shows only the note. */
export const DECLINE_REASONS = ["not_fit", "filled", "price", "other"] as const;
export const DeclineReason = z.enum(DECLINE_REASONS);
export type DeclineReason = z.infer<typeof DeclineReason>;
/**
 * The reason as it is saved and shown to the creator: the brand's own, or "expired" when the listing ended
 * with no answer. Only the server writes that one (services/ended-listings.ts).
 */
export type ResultReason = DeclineReason | "expired";
/**
 * Why the brand no longer sees an application of a listing that is over: nobody answered in time, the listing
 * was closed without choosing them, or the brand declined them itself (founders, 2026-12-30).
 */
export type HiddenReason = "expired" | "closed" | "declined";
/** The optional note to the creator on a decline. */
export const DECLINE_NOTE_MAX = 300;

/**
 * PATCH /api/applications/[id]: status, note, or both. Declining needs a reason; the note to the creator
 * is optional (D3).
 */
export const ApplicationReviewInput = z
  .object({
    brand_status: BrandApplicationStatus.optional(),
    brand_note: z.preprocess(
      blankToNullKeepMissing,
      z.string().trim().max(BRAND_NOTE_MAX, "validation.tooLong").nullable().optional(),
    ),
    decline_reason: DeclineReason.optional(),
    decline_note: z.preprocess(
      blankToNullKeepMissing,
      z.string().trim().max(DECLINE_NOTE_MAX, "validation.tooLong").nullable().optional(),
    ),
  })
  .refine((v) => v.brand_status !== undefined || v.brand_note !== undefined, "validation.required")
  .refine((v) => v.brand_status !== "declined" || v.decline_reason !== undefined, {
    message: "validation.required",
    path: ["decline_reason"],
  });
export type ApplicationReviewInput = z.infer<typeof ApplicationReviewInput>;

export const ApplicationsSeenInput = z.object({ ids: z.array(z.uuid()).min(1).max(200) });

/** "" → null (clear the note); a missing key stays missing (leave the note alone). */
function blankToNullKeepMissing(v: unknown) {
  return v === undefined ? undefined : blankToNull(v);
}

/**
 * How far the brand has got with an application, as the creator sees it in Müraciətlərim (spec
 * "Application status for creators"). Four stages that only move forward; `latest` is the last thing
 * that happened and can be finer than the stage ("profile viewed" is still `seen`).
 */
export const APPLICATION_STAGES = ["sent", "seen", "contact", "result"] as const;
export type ApplicationStage = (typeof APPLICATION_STAGES)[number];
export type ApplicationProgressEvent =
  "sent" | "seen" | "profile_viewed" | "contacts_opened" | "instagram_clicked" | "accepted" | "declined";
export type ApplicationProgress = {
  stage: ApplicationStage;
  latest: ApplicationProgressEvent;
  latest_at: string;
  /** Everything that has happened so far, each kind once: the dots name what the brand did. */
  events: ApplicationProgressEvent[];
  /** When each of them first happened: the timeline puts the day next to its step. */
  at: Partial<Record<ApplicationProgressEvent, string>>;
  /** How many times the brand did it (profile, contacts, Instagram), when more than once. */
  times: Partial<Record<ApplicationProgressEvent, number>>;
  /** False once the listing is off the board or past its deadline: nothing more will happen. */
  listing_open: boolean;
};

/**
 * How a listing's selection went, shown to a creator the brand declined (Müraciətlərim and the decline
 * e-mail, founders 2026-12-21). A number appears only when it says something: the applicants from
 * `SELECTION_APPLIED_FROM`, the chosen from one. Null when not shown.
 */
export const SELECTION_APPLIED_FROM = 10;
export type ApplicationSelection = { applied: number | null; chosen: number | null };
export const shownSelection = (applied: number, chosen: number): ApplicationSelection => ({
  applied: applied >= SELECTION_APPLIED_FROM ? applied : null,
  chosen: chosen > 0 ? chosen : null,
});
