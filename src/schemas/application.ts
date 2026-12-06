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
 * Private bookkeeping: the creator never sees it and is not told when it changes.
 */
export const BRAND_APPLICATION_STATUSES = ["new", "shortlisted", "contacted", "declined"] as const;
export const BrandApplicationStatus = z.enum(BRAND_APPLICATION_STATUSES);
export type BrandApplicationStatus = z.infer<typeof BrandApplicationStatus>;

export const BRAND_NOTE_MAX = 1000;

/** PATCH /api/applications/[id]: either field, or both. */
export const ApplicationReviewInput = z
  .object({
    brand_status: BrandApplicationStatus.optional(),
    brand_note: z.preprocess(
      blankToNullKeepMissing,
      z.string().trim().max(BRAND_NOTE_MAX, "validation.tooLong").nullable().optional(),
    ),
  })
  .refine((v) => v.brand_status !== undefined || v.brand_note !== undefined, "validation.required");
export type ApplicationReviewInput = z.infer<typeof ApplicationReviewInput>;

export const ApplicationsSeenInput = z.object({ ids: z.array(z.uuid()).min(1).max(200) });

/** "" → null (clear the note); a missing key stays missing (leave the note alone). */
function blankToNullKeepMissing(v: unknown) {
  return v === undefined ? undefined : blankToNull(v);
}
