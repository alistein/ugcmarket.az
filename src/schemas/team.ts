import { z } from "zod";

/** Roles inside a brand's team (wiki decisions/brand-dashboard, D4). */
export const BRAND_ROLES = ["owner", "member"] as const;
export const BrandRole = z.enum(BRAND_ROLES);
export type BrandRole = z.infer<typeof BrandRole>;

/** Members of one brand, pending invites included. */
export const TEAM_MAX = 10;
export const INVITE_DAYS = 7;

export const TeamInviteInput = z.object({
  email: z
    .string({ error: "validation.required" })
    .trim()
    .toLowerCase()
    .min(1, "validation.required")
    .max(254, "validation.tooLong")
    .pipe(z.email("validation.email")),
  role: BrandRole,
});
export type TeamInviteInput = z.infer<typeof TeamInviteInput>;

export const TeamRoleInput = z.object({ role: BrandRole });
export type TeamRoleInput = z.infer<typeof TeamRoleInput>;
