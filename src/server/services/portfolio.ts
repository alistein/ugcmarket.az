import "server-only";
import type { z } from "zod";
import { ALL_VIDEOS_SLUG, brandName, COLLABS_SLUG, folderPage, publicPortfolio } from "@/lib/portfolio";
import type {
  FolderInput,
  FolderUpdate,
  Portfolio,
  PortfolioBrandInput,
  PortfolioBrandUpdate,
  PortfolioFolderPage,
  PortfolioItemUpdate,
} from "@/schemas";
import { track } from "@/server/analytics";
import type { SessionUser } from "@/server/auth";
import { missing } from "@/server/db/missing";
import { createAdminClient, createUserClient } from "@/server/db/supabase";
import { ApiError, errors } from "@/server/http/errors";
import { getCreatorForViewer, getMyCreator } from "./creators";
import {
  type BrandRow,
  buildPortfolio,
  type CollabRow,
  type CreatorRow,
  type FolderRow,
} from "./portfolio-build";
import { orThrow, setBrandLinks, setFolderItems, setItemFolders } from "./portfolio-links";
import { lookupAccount } from "./social-stats";

/**
 * The creator's portfolio (spec docs/specs/creator-portfolio.md): the page at /@handle, its folders and
 * the brands the creator worked with. Creators are not readable with the public key, so reads use the
 * service role after the viewer was checked, with public fields only and never contacts. The owner
 * writes with their own client (RLS).
 */

const CREATOR_FIELDS =
  "id, handle, display_name, avatar_url, city, bio, categories, shoot_options, paid_open, barter_open, repost_open, review_status, creator_socials(network, handle, followers), creator_social_stats(network, handle, followers, fetched_at), portfolio_items(id, url, network, title, created_at, portfolio_item_stats(owner_handle, views, likes, comments, posted_at, fetched_at, thumbnail_url, caption, duration_seconds))";

async function readPortfolio(creatorId: string): Promise<Portfolio> {
  const db = createAdminClient();
  const [creator, folders, brands] = await Promise.all([
    db
      .from("creators")
      .select(CREATOR_FIELDS)
      .eq("id", creatorId)
      .order("position", { referencedTable: "portfolio_items" })
      .single(),
    db
      .from("portfolio_folders")
      .select(
        "id, kind, name, slug, description, position, portfolio_folder_items(portfolio_item_id, position)",
      )
      .eq("creator_id", creatorId),
    db
      .from("portfolio_brands")
      .select("id, handle, name, avatar_url, brand_id, portfolio_brand_items(portfolio_item_id)")
      .eq("creator_id", creatorId),
  ]);
  if (creator.error) throw creator.error;
  if (folders.error && !missing(folders.error)) throw folders.error;
  if (brands.error && !missing(brands.error)) throw brands.error;
  return buildPortfolio({
    creator: creator.data as unknown as CreatorRow,
    folders: folders.error ? null : (folders.data as unknown as FolderRow[]),
    brands: brands.error ? null : (brands.data as unknown as BrandRow[]),
    collabs: await readCollabs(creatorId),
  });
}

/** Videos of the creator's accepted UGCMarket collaborations that are in the portfolio, with their brand. */
async function readCollabs(creatorId: string): Promise<CollabRow[]> {
  const { data, error } = await createAdminClient()
    .from("post_submissions")
    .select(
      "portfolio_item_id, application:applications!inner(creator_id, result, campaign:campaigns!inner(brand:brands!inner(id, name, logo_url)))",
    )
    .not("portfolio_item_id", "is", null)
    .eq("application.creator_id", creatorId)
    .eq("application.result", "accepted");
  // Before the results or the collaboration video migration there are none.
  if (missing(error)) return [];
  if (error) throw error;
  return (
    data as unknown as {
      portfolio_item_id: string;
      application: { campaign: { brand: CollabRow["brand"] } };
    }[]
  ).map((r) => ({ portfolio_item_id: r.portfolio_item_id, brand: r.application.campaign.brand }));
}

// ── Public reads ─────────────────────────────────────────────────────────

/** null: no such creator, or not visible to this viewer (same rule as the profile). */
export async function getPortfolioForViewer(
  user: SessionUser | null,
  handle: string,
): Promise<Portfolio | null> {
  const creator = await getCreatorForViewer(user, handle);
  return creator && publicPortfolio(await readPortfolio(creator.id));
}

/**
 * One folder, by its link. A link from before a rename answers with the folder under its new slug and the
 * page moves there. An empty folder is not found for anyone but its owner. "Ən yaxşı işlər", which every
 * creator had until 2026-12-28, and an "Əməkdaşlıqlar" without videos lead to "Hamısı".
 */
export async function getFolderForViewer(
  user: SessionUser | null,
  handle: string,
  slug: string,
): Promise<PortfolioFolderPage | null> {
  const creator = await getCreatorForViewer(user, handle);
  if (!creator) return null;
  const portfolio = publicPortfolio(await readPortfolio(creator.id));
  const wanted = slug.toLowerCase();
  const page = folderPage(portfolio, wanted);
  if (page) return page;
  const { data, error } = await createAdminClient()
    .from("portfolio_folder_slugs")
    .select("folder_id")
    .eq("creator_id", creator.id)
    .eq("slug", wanted)
    .maybeSingle();
  if (missing(error)) return null;
  if (error) throw error;
  const moved = data && portfolio.folders.find((f) => f.id === data.folder_id);
  if (moved) return folderPage(portfolio, moved.slug);
  return ["en-yaxsi-isler", COLLABS_SLUG].includes(wanted) ? folderPage(portfolio, ALL_VIDEOS_SLUG) : null;
}

// ── The owner ────────────────────────────────────────────────────────────
// Every change answers with the whole portfolio, so the page has every count right at once.

export async function getMyPortfolio(user: SessionUser): Promise<Portfolio> {
  return readPortfolio((await getMyCreator(user)).id);
}

export async function createFolder(user: SessionUser, input: z.output<typeof FolderInput>) {
  const me = await getMyCreator(user);
  const db = await createUserClient();
  const { data: last, error: lastError } = await db
    .from("portfolio_folders")
    .select("position")
    .eq("creator_id", me.id)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  orThrow(lastError);
  const { data, error } = await db
    .from("portfolio_folders")
    .insert({
      creator_id: me.id,
      name: input.name,
      description: input.description ?? null,
      position: (last?.position ?? -1) + 1,
    })
    .select("id")
    .single();
  orThrow(error);
  if (input.item_ids?.length) await setFolderItems(db, data!.id, input.item_ids);
  await track(user.id, "portfolio_folder_created", {
    folder_id: data!.id,
    videos: input.item_ids?.length ?? 0,
  });
  return { folder_id: data!.id, portfolio: await readPortfolio(me.id) };
}

export async function updateFolder(user: SessionUser, id: string, input: z.output<typeof FolderUpdate>) {
  const me = await getMyCreator(user);
  const db = await createUserClient();
  const { item_ids, ...fields } = input;
  const { data, error } = await (
    Object.keys(fields).length
      ? db.from("portfolio_folders").update(fields).eq("id", id).select("id")
      : db.from("portfolio_folders").select("id").eq("id", id)
  ).maybeSingle();
  orThrow(error);
  if (!data) throw errors.notFound("folder");
  if (item_ids) await setFolderItems(db, id, item_ids);
  return readPortfolio(me.id);
}

/** Any folder in the database, so not "Hamısı" and "Əməkdaşlıqlar". The videos stay. */
export async function deleteFolder(user: SessionUser, id: string) {
  const me = await getMyCreator(user);
  const db = await createUserClient();
  const { data, error } = await db
    .from("portfolio_folders")
    .select("id")
    .eq("id", id)
    .eq("creator_id", me.id)
    .maybeSingle();
  orThrow(error);
  if (!data) throw errors.notFound("folder");
  const gone = await db.from("portfolio_folders").delete().eq("id", id).select("id");
  orThrow(gone.error);
  // Before migration 20261231140000 the database keeps the starting folders without an error: say so.
  if (!gone.data?.length) throw errors.conflict("portfolio_folder_default");
  return readPortfolio(me.id);
}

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
 * Add a brand the creator worked with, by its Instagram: its name and photo come from there. When
 * Instagram can't be read right now (not the creator's fault) the brand is saved under its username.
 */
export async function addPortfolioBrand(user: SessionUser, input: z.output<typeof PortfolioBrandInput>) {
  const me = await getMyCreator(user);
  const handle = input.instagram;
  if (me.creator_socials.some((s) => s.network === "instagram" && s.handle.toLowerCase() === handle))
    throw new ApiError(422, "portfolio_brand_self", "errors.portfolio_brand_self");

  const db = await createUserClient();
  // Before the paid lookup: a brand they already have.
  const { data: existing, error: existingError } = await db
    .from("portfolio_brands")
    .select("id")
    .eq("creator_id", me.id)
    .eq("handle", handle)
    .maybeSingle();
  orThrow(existingError);
  if (existing) throw errors.conflict("portfolio_brand_exists");

  const account = await lookupAccount(user, "instagram", handle).catch((e) => {
    if (e instanceof ApiError && e.status >= 500) return null;
    throw e;
  });
  // The creator can't write this table (only rename and delete), so nobody can fake a brand's photo.
  const { data, error } = await createAdminClient()
    .from("portfolio_brands")
    .insert({
      creator_id: me.id,
      handle,
      name: brandName(account?.value.name, handle),
      avatar_url: account?.value.avatar_url ?? null,
      brand_id: await platformBrandByInstagram(handle),
    })
    .select("id")
    .single();
  if (error?.code === "23505") throw errors.conflict("portfolio_brand_exists");
  orThrow(error);
  if (input.item_ids?.length) await setBrandLinks(db, { brandId: data!.id, itemIds: input.item_ids });
  await track(user.id, "portfolio_brand_added", { handle, videos: input.item_ids?.length ?? 0 });
  return { brand_id: data!.id, portfolio: await readPortfolio(me.id) };
}

export async function updatePortfolioBrand(
  user: SessionUser,
  id: string,
  input: z.output<typeof PortfolioBrandUpdate>,
) {
  const me = await getMyCreator(user);
  const db = await createUserClient();
  const { data, error } = await (
    input.name === undefined
      ? db.from("portfolio_brands").select("id").eq("id", id)
      : db.from("portfolio_brands").update({ name: input.name }).eq("id", id).select("id")
  ).maybeSingle();
  orThrow(error);
  if (!data) throw errors.notFound("brand");
  if (input.item_ids) await setBrandLinks(db, { brandId: id, itemIds: input.item_ids });
  return readPortfolio(me.id);
}

/** The videos stay in the portfolio; ones from the brand's own page then show without numbers. */
export async function removePortfolioBrand(user: SessionUser, id: string) {
  const me = await getMyCreator(user);
  const db = await createUserClient();
  orThrow((await db.from("portfolio_brands").delete().eq("id", id).eq("creator_id", me.id)).error);
  return readPortfolio(me.id);
}

export async function updatePortfolioItem(
  user: SessionUser,
  id: string,
  input: z.output<typeof PortfolioItemUpdate>,
) {
  const me = await getMyCreator(user);
  if (!me.portfolio_items.some((i) => i.id === id)) throw errors.notFound("post");
  const db = await createUserClient();
  if (input.title !== undefined)
    orThrow((await db.from("portfolio_items").update({ title: input.title }).eq("id", id)).error);
  if (input.folder_ids) await setItemFolders(db, id, input.folder_ids);
  if (input.brand_ids) await setBrandLinks(db, { itemId: id, brandIds: input.brand_ids });
  return readPortfolio(me.id);
}
