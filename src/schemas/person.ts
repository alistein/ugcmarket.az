import { z } from "zod";
import { Locale } from "./common";

/** A person's own name (not the brand's): team list, dashboard sidebar, settings. */
export const PersonName = z
  .string({ error: "validation.required" })
  .trim()
  .min(1, "validation.required")
  .max(80, "validation.tooLong");

/** PATCH /api/me: language and/or the person's name. */
export const MePatch = z
  .object({ locale: Locale.optional(), full_name: PersonName.optional() })
  .refine((v) => v.locale !== undefined || v.full_name !== undefined);
export type MePatch = z.infer<typeof MePatch>;

/** The name field on its own (settings, invite page). */
export const PersonNameInput = z.object({ full_name: PersonName });
export type PersonNameInput = z.infer<typeof PersonNameInput>;
