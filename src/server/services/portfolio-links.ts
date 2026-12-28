import "server-only";
import { missing } from "@/server/db/missing";
import { createAdminClient, type createUserClient } from "@/server/db/supabase";
import { ApiError } from "@/server/http/errors";

/**
 * Which videos are in which folder, and which were made for which brand (spec docs/specs/creator-portfolio.md).
 * Kept apart from `portfolio.ts` because adding a video (`creators.ts`) and refreshing its numbers
 * (`social-stats.ts`) need it too. Writes go through the creator's own client: RLS checks that both the
 * video and the folder or brand are theirs.
 */

type Db = Awaited<ReturnType<typeof createUserClient>>;

/** The migration isn't applied yet: the pages still work, only editing folders and brands waits. */
export const notReady = () => new ApiError(503, "portfolio_unavailable", "errors.portfolio_unavailable");

export function orThrow(error: { code?: string; message: string } | null) {
  if (!error) return;
  if (missing(error)) throw notReady();
  // RLS or a foreign key: an id that isn't theirs, or is gone.
  if (error.code === "42501" || error.code === "23503")
    throw new ApiError(404, "not_found", "errors.notFound.resource");
  throw error;
}

/** Instagram usernames of the brands in a creator's portfolio → the brand's row. Empty before the migration. */
export async function portfolioBrandHandles(creatorId: string): Promise<Map<string, string>> {
  const { data, error } = await createAdminClient()
    .from("portfolio_brands")
    .select("id, handle")
    .eq("creator_id", creatorId);
  if (missing(error)) return new Map();
  if (error) throw error;
  return new Map(data.map((b) => [b.handle, b.id]));
}

// Ids go in the URL of a delete: long lists are sent in parts.
const CHUNK = 100;
const chunks = <T>(list: T[]) =>
  Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, i) => list.slice(i * CHUNK, (i + 1) * CHUNK));

/** The folder holds exactly these videos, in this order. New ones are written before old ones go. */
export async function setFolderItems(db: Db, folderId: string, itemIds: string[]) {
  const { data, error } = await db
    .from("portfolio_folder_items")
    .select("portfolio_item_id")
    .eq("folder_id", folderId);
  orThrow(error);
  if (itemIds.length) {
    const rows = itemIds.map((id, position) => ({ folder_id: folderId, portfolio_item_id: id, position }));
    orThrow((await db.from("portfolio_folder_items").upsert(rows)).error);
  }
  const keep = new Set(itemIds);
  const gone = (data ?? []).map((r) => r.portfolio_item_id).filter((id) => !keep.has(id));
  for (const part of chunks(gone))
    orThrow(
      (
        await db
          .from("portfolio_folder_items")
          .delete()
          .eq("folder_id", folderId)
          .in("portfolio_item_id", part)
      ).error,
    );
}

/** The video is in exactly these folders. Where it is new, it goes last; elsewhere it keeps its place. */
export async function setItemFolders(db: Db, itemId: string, folderIds: string[]) {
  const { data, error } = await db
    .from("portfolio_folder_items")
    .select("folder_id")
    .eq("portfolio_item_id", itemId);
  orThrow(error);
  const current = new Set((data ?? []).map((r) => r.folder_id));
  const added = folderIds.filter((id) => !current.has(id));
  if (added.length) {
    const last = new Map<string, number>();
    const { data: places, error: placesError } = await db
      .from("portfolio_folder_items")
      .select("folder_id, position")
      .in("folder_id", added);
    orThrow(placesError);
    for (const p of places ?? []) last.set(p.folder_id, Math.max(last.get(p.folder_id) ?? -1, p.position));
    const rows = added.map((id) => ({
      folder_id: id,
      portfolio_item_id: itemId,
      position: (last.get(id) ?? -1) + 1,
    }));
    orThrow((await db.from("portfolio_folder_items").insert(rows)).error);
  }
  const gone = [...current].filter((id) => !folderIds.includes(id));
  for (const part of chunks(gone))
    orThrow(
      (await db.from("portfolio_folder_items").delete().eq("portfolio_item_id", itemId).in("folder_id", part))
        .error,
    );
}

/** The videos of one brand, or the brands of one video: exactly these pairs. `keep`: these and the ones there. */
export async function setBrandLinks(
  db: Db,
  side: { brandId: string; itemIds: string[] } | { itemId: string; brandIds: string[] },
  { keep = false }: { keep?: boolean } = {},
) {
  const byBrand = "brandId" in side;
  const [own, id] = byBrand
    ? (["portfolio_brand_id", side.brandId] as const)
    : (["portfolio_item_id", side.itemId] as const);
  const other = byBrand ? "portfolio_item_id" : "portfolio_brand_id";
  const wanted = byBrand ? side.itemIds : side.brandIds;

  const { data, error } = await db
    .from("portfolio_brand_items")
    .select("portfolio_brand_id, portfolio_item_id")
    .eq(own, id);
  orThrow(error);
  const current = new Set((data ?? []).map((r) => r[other]));
  const rows = wanted
    .filter((x) => !current.has(x))
    .map((x) =>
      byBrand
        ? { portfolio_brand_id: id, portfolio_item_id: x }
        : { portfolio_brand_id: x, portfolio_item_id: id },
    );
  if (rows.length) orThrow((await db.from("portfolio_brand_items").insert(rows)).error);
  if (keep) return;
  const gone = [...current].filter((x) => !wanted.includes(x));
  for (const part of chunks(gone))
    orThrow((await db.from("portfolio_brand_items").delete().eq(own, id).in(other, part)).error);
}

/**
 * Put a video that was just added where it belongs. No folders named (the editor in /me/profile, a
 * collaboration video): "Ən yaxşı işlər", if the creator still has it. The video itself is saved by now, so a failure here is logged
 * and the creator can still file it by hand.
 */
export async function fileNewItem(
  db: Db,
  creatorId: string,
  itemId: string,
  to: { folder_ids?: string[]; brand_ids?: string[] },
) {
  try {
    let folders = to.folder_ids;
    if (!folders) {
      const { data, error } = await db
        .from("portfolio_folders")
        .select("id")
        .eq("creator_id", creatorId)
        .eq("kind", "best")
        .maybeSingle();
      if (missing(error)) return;
      if (error) throw error;
      folders = data ? [data.id] : [];
    }
    if (folders.length) await setItemFolders(db, itemId, [...new Set(folders)]);
    const brands = [...new Set(to.brand_ids ?? [])];
    if (brands.length) await setBrandLinks(db, { itemId, brandIds: brands });
  } catch (e) {
    console.error("[portfolio] filing a new video failed", e);
  }
}
