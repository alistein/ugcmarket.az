import "server-only";
import { brandName } from "@/lib/portfolio";
import { track } from "@/server/analytics";
import type { SessionUser } from "@/server/auth";
import { createAdminClient } from "@/server/db/supabase";
import { ApiError } from "@/server/http/errors";
import { orThrow, portfolioBrandHandles } from "./portfolio-links";
import { lookupAccount } from "./social-stats";

/**
 * How a brand gets into a creator's portfolio (spec docs/specs/creator-portfolio.md): added by its
 * Instagram link (`portfolio.ts`), or by a video found on its page (`creators.ts`).
 */

/** The brand on UGCMarket whose Instagram this is, if exactly one: it is then listed once, not twice. */
async function platformBrandByInstagram(handle: string) {
  // "_" matches any letter in LIKE, so the rows are compared again below.
  const { data, error } = await createAdminClient()
    .from("brand_contacts")
    .select("brand_id, instagram")
    .ilike("instagram", handle.replace(/[\\%_]/g, "\\$&"));
  if (error) {
    console.warn("[portfolio] brand match failed", error.code);
    return null;
  }
  const same = data.filter((b) => b.instagram?.toLowerCase() === handle);
  return same.length === 1 ? same[0].brand_id : null;
}

/**
 * Save the account as one of the creator's brands: its name and photo come from Instagram. When Instagram
 * can't be read right now (not the creator's fault) it is saved under its username, and with `quiet` also
 * when the lookup is refused for any other reason. null: they already have it.
 */
export async function createPortfolioBrand(
  user: SessionUser,
  creatorId: string,
  handle: string,
  { quiet = false }: { quiet?: boolean } = {},
): Promise<string | null> {
  const account = await lookupAccount(user, "instagram", handle).catch((e) => {
    if (quiet || (e instanceof ApiError && e.status >= 500)) return null;
    throw e;
  });
  // The creator can't write this table (only rename and delete), so nobody can fake a brand's photo.
  const { data, error } = await createAdminClient()
    .from("portfolio_brands")
    .insert({
      creator_id: creatorId,
      handle,
      name: brandName(account?.value.name, handle),
      avatar_url: account?.value.avatar_url ?? null,
      brand_id: await platformBrandByInstagram(handle),
    })
    .select("id")
    .single();
  if (error?.code === "23505") return null;
  orThrow(error);
  return data!.id;
}

/**
 * The brand whose page a new video is on, added if the creator doesn't have it yet. Never blocks the video:
 * when it fails, the video is saved without a brand and the creator can still pick one by hand.
 */
export async function brandOfPost(
  user: SessionUser,
  creatorId: string,
  handle: string,
): Promise<string | null> {
  try {
    const existing = (await portfolioBrandHandles(creatorId)).get(handle);
    if (existing) return existing;
    const id = await createPortfolioBrand(user, creatorId, handle, { quiet: true });
    // Added by another request meanwhile (two videos of one brand at once).
    if (!id) return (await portfolioBrandHandles(creatorId)).get(handle) ?? null;
    await track(user.id, "portfolio_brand_added", { handle, videos: 1 });
    return id;
  } catch (e) {
    console.error("[portfolio] adding the brand of a video failed", e);
    return null;
  }
}
