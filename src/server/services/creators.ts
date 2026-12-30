import "server-only";
import { after } from "next/server";
import { env } from "@/lib/env";
import type {
  CreatorProfileInput,
  CreatorProfileUpdate,
  CreatorPriceInput,
  CreatorSocialInput,
  CreatorViewSource,
} from "@/schemas";
import { CREATOR_SHOWCASE_SIZE, isEnabledNetwork } from "@/schemas";
import { creatorCompleteness } from "@/lib/creator-completeness";
import { signal } from "./creator-signals";
import type { PortfolioItem } from "@/schemas/creator";
import { track } from "@/server/analytics";
import type { SessionUser } from "@/server/auth";
import { createAdminClient, createUserClient } from "@/server/db/supabase";
import { ApiError, errors } from "@/server/http/errors";
import { missing } from "@/server/db/missing";
import {
  checkPost,
  ownsPost,
  refreshCreatorSocialStatsQuietly,
  refreshPortfolioItemStatsQuietly,
  savePostStats,
} from "./social-stats";
import { findMembership } from "./brands";
import { isHidden } from "./application-visibility";
import { brandOfPost } from "./portfolio-brands";
import { fileNewItem } from "./portfolio-links";
import { applyInstagramPrefillQuietly } from "./instagram-prefill";
import { resolveInstagramShareLink } from "@/server/social/share-link";

type Db = Awaited<ReturnType<typeof createUserClient>>;

const PUBLIC_FIELDS =
  "id, handle, display_name, avatar_url, gender, birth_year, city, country, categories, languages, bio, paid_open, barter_open, repost_open, shoot_options, skills, review_status, created_at, creator_socials(network, handle, followers, avg_views, verified), creator_social_stats(network, handle, followers, posts, avg_views, avg_likes, source, fetched_at), creator_prices(format, amount, currency), portfolio_items(id, url, network, title, position, portfolio_item_stats(owner_handle, views, likes, comments, posted_at, fetched_at, thumbnail_url, caption, hashtags, mentions, duration_seconds, music, paid_partnership))";

/**
 * Public profile, one creator by handle (also used by generateMetadata). Creators are not readable
 * from the database with the public key (scraping), so this reads with the service role: approved
 * only, PUBLIC_FIELDS only, never contacts.
 */
export async function getPublicCreator(handle: string) {
  const { data, error } = await createAdminClient()
    .from("creators")
    .select(PUBLIC_FIELDS)
    .eq("handle", handle.toLowerCase())
    .eq("review_status", "approved")
    .order("position", { referencedTable: "portfolio_items" })
    .maybeSingle();
  if (error) throw error;
  return data;
}

/**
 * A creator's profile as the viewer may see it: approved profiles for everyone (getPublicCreator);
 * a pending one also for a member of a brand it applied to, since creators could apply before the review
 * until 2026-12-30. Rejected profiles stay hidden.
 */
export async function getCreatorForViewer(
  user: SessionUser | null,
  handle: string,
  from: CreatorViewSource = "profile",
) {
  const creator = await findCreatorForViewer(user, handle);
  // A brand member looking at a creator is a signal the creator hears about (spec "Creator interest").
  // The applicant sheet shows the whole profile, so opening it counts the same (founders, 2026-12-18).
  if (creator) signal(user, creator.id, "profile_viewed", null, from);
  return creator;
}

async function findCreatorForViewer(user: SessionUser | null, handle: string) {
  const approved = await getPublicCreator(handle);
  if (approved || !user) return approved;
  const db = createAdminClient();
  const { data, error } = await db
    .from("creators")
    .select(PUBLIC_FIELDS)
    .eq("handle", handle.toLowerCase())
    .eq("review_status", "pending")
    .order("position", { referencedTable: "portfolio_items" })
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const supabase = await createUserClient();
  const { data: applied, error: appliedError } = await supabase.rpc("creator_applied_to_my_brand", {
    cr: data.id,
  });
  if (appliedError) throw appliedError;
  return applied ? data : null;
}

const SHOWCASE_FIELDS =
  "id, handle, display_name, avatar_url, categories, bio, paid_open, barter_open, creator_socials(network, handle, followers, verified), creator_social_stats(network, handle, followers, fetched_at)";

/**
 * Landing showcase: the approved creators with a photo and the biggest audience (founders,
 * 2026-12-03). Fixed size with no paging or total: the only public list of creators, so it must
 * not let anyone page through all of them. Service role (see getPublicCreator), SHOWCASE_FIELDS only.
 */
export async function listShowcaseCreators() {
  if (showcase && Date.now() - showcase.at < SHOWCASE_TTL_MS) return showcase.rows;
  const rows = await loadShowcaseCreators();
  showcase = { at: Date.now(), rows };
  return rows;
}

/** Every landing view asks for the same public list, so it is read from the database once per 15 minutes. */
const SHOWCASE_TTL_MS = 15 * 60_000;
let showcase: { at: number; rows: Awaited<ReturnType<typeof loadShowcaseCreators>> } | null = null;

async function loadShowcaseCreators() {
  // Followers sit in child rows (checked stats, else self-reported), which PostgREST cannot sort
  // the parent by. Approved creators are a few dozen, so sort them here; revisit with a column
  // or view when the list grows past a few hundred.
  const { data, error } = await createAdminClient()
    .from("creators")
    .select(SHOWCASE_FIELDS)
    .eq("review_status", "approved")
    .not("avatar_url", "is", null)
    .order("created_at", { ascending: false })
    .order("id")
    .limit(1000);
  if (error) throw error;
  return [...data].sort((x, y) => audienceOf(y) - audienceOf(x)).slice(0, CREATOR_SHOWCASE_SIZE);
}

type AudienceRow = {
  creator_socials: { network: string; handle: string; followers: number | null }[];
  creator_social_stats: { network: string; handle: string; followers: number | null }[] | null;
};

/** Followers on the first live network: checked numbers when the handle matches, else self-reported. */
function audienceOf(c: AudienceRow) {
  const s = c.creator_socials.find((x) => isEnabledNetwork(x.network));
  if (!s) return 0;
  const st = c.creator_social_stats?.find(
    (x) =>
      x.network === s.network && x.handle.toLowerCase() === s.handle.toLowerCase() && x.followers != null,
  );
  return st?.followers ?? s.followers ?? 0;
}

/** Own profile incl. private contacts and review status. null when not created yet. */
export async function findMyCreator(user: SessionUser) {
  const supabase = await createUserClient();
  const { data, error } = await supabase
    .from("creators")
    .select(`${PUBLIC_FIELDS}, creator_contacts(instagram, phone)`)
    .eq("profile_id", user.id)
    .order("position", { referencedTable: "portfolio_items" })
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { creator_contacts, ...rest } = data;
  const contacts = Array.isArray(creator_contacts) ? creator_contacts[0] : creator_contacts;
  return { ...rest, contact_instagram: contacts?.instagram ?? null, contact_phone: contacts?.phone ?? null };
}

export async function getMyCreator(user: SessionUser) {
  const me = await findMyCreator(user);
  if (!me) throw errors.notFound("creator");
  return me;
}

type MyCreatorRow = Awaited<ReturnType<typeof getMyCreator>>;

/** Completeness over live networks only, as the profile screens count it (the apply check uses it too). */
export function liveCompleteness(c: MyCreatorRow) {
  return creatorCompleteness({
    ...c,
    creator_socials: c.creator_socials.filter((s) => isEnabledNetwork(s.network)),
    portfolio_items: c.portfolio_items.filter((p) => isEnabledNetwork(p.network)),
  }).total;
}

/** A pending creator at this completeness is worth reviewing: the admins get one push (founders, 2026-12-08). */
export const REVIEW_READY_PERCENT = 60;

/**
 * One `creator.ready` push per creator, the first time a pending profile reaches REVIEW_READY_PERCENT
 * (admin panel `server/push/registry.ts` sends it). Runs after the response; never fails a save.
 */
function pushIfReadyForReview(c: MyCreatorRow) {
  if (c.review_status !== "pending") return;
  const percent = liveCompleteness(c);
  if (percent < REVIEW_READY_PERCENT) return;
  after(async () => {
    const db = createAdminClient();
    const { data: sent, error } = await db
      .from("push_events")
      .select("id")
      .eq("type", "creator.ready")
      .eq("target_id", c.id)
      .limit(1);
    if (error) return console.error("creator.ready push:", error.message);
    if (sent.length) return;
    const { error: insertError } = await db.from("push_events").insert({
      type: "creator.ready",
      target_id: c.id,
      payload: { name: c.display_name, handle: c.handle, percent },
    });
    if (insertError) console.error("creator.ready push:", insertError.message);
  });
}

/** Only files the user uploaded to our avatars bucket (their own folder) are accepted. */
function assertOwnAvatar(user: SessionUser, url: string | null | undefined) {
  if (!url) return;
  const prefix = `${env.supabaseUrl}/storage/v1/object/public/avatars/${user.id}/`;
  if (!url.startsWith(prefix))
    throw errors.validation({ fieldErrors: { avatar_url: ["validation.avatar"] } });
}

async function replaceSocials(db: Db, creatorId: string, socials: CreatorSocialInput[]) {
  const del = await db.from("creator_socials").delete().eq("creator_id", creatorId);
  if (del.error) throw del.error;
  if (!socials.length) return;
  const { error } = await db
    .from("creator_socials")
    .insert(socials.map((s) => ({ ...s, creator_id: creatorId })));
  if (error) throw error;
}

async function replacePrices(db: Db, creatorId: string, prices: CreatorPriceInput[]) {
  const del = await db.from("creator_prices").delete().eq("creator_id", creatorId);
  if (del.error) throw del.error;
  if (!prices.length) return;
  const { error } = await db
    .from("creator_prices")
    .insert(prices.map((p) => ({ ...p, creator_id: creatorId })));
  if (error) throw error;
}

async function saveContacts(
  db: Db,
  creatorId: string,
  instagram: string | null | undefined,
  phone: string | null | undefined,
) {
  if (instagram === undefined && phone === undefined) return;
  const row: { creator_id: string; instagram?: string | null; phone?: string | null } = {
    creator_id: creatorId,
  };
  if (instagram !== undefined) row.instagram = instagram;
  if (phone !== undefined) row.phone = phone;
  const { error } = await db.from("creator_contacts").upsert(row);
  if (error) throw error;
}

const handleTaken = (e: { code?: string } | null) => e?.code === "23505";

export async function isHandleAvailable(handle: string) {
  const supabase = await createUserClient();
  const { data, error } = await supabase.rpc("handle_available", { h: handle.toLowerCase() });
  // PGRST202 = function not found → migration 20261112100000_creator_profile.sql not applied.
  if (error?.code === "PGRST202") {
    throw new Error(
      "handle_available() is missing in the database. Run `pnpm db:push && pnpm db:types:remote`.",
    );
  }
  if (error) throw error;
  return !!data;
}

export async function createMyCreator(user: SessionUser, input: CreatorProfileInput) {
  if (await findMyCreator(user)) throw errors.conflict("creator_exists");
  assertOwnAvatar(user, input.avatar_url);
  const supabase = await createUserClient();
  const { contact_instagram, contact_phone, socials, prices, prefill_from_instagram, ...profile } = input;
  const { data, error } = await supabase
    .from("creators")
    .insert({ ...profile, profile_id: user.id })
    .select("id, handle")
    .single();
  if (handleTaken(error)) throw errors.conflict("handle_taken");
  if (error) throw error;

  // Not transactional (PostgREST); a failure here leaves a valid profile the user can finish editing.
  await saveContacts(supabase, data.id, contact_instagram ?? null, contact_phone ?? null);
  if (socials?.length) await replaceSocials(supabase, data.id, socials);
  if (prices?.length) await replacePrices(supabase, data.id, prices);
  // Sign-up doesn't ask to connect the account: look the numbers up now, so the new profile
  // shows them right away. Never throws; a failed lookup can be retried from the profile.
  if (socials?.length) await refreshCreatorSocialStatsQuietly(data.id);
  // The lookup above (or the one started on the socials step) is cached: fill the empty
  // avatar/bio from it. Only values the creator left empty; never fails the sign-up.
  if (prefill_from_instagram && socials?.some((s) => s.network === "instagram"))
    await applyInstagramPrefillQuietly(data.id);
  await track(
    user.id,
    "creator_profile_completed",
    { city: profile.city, categories: profile.categories, networks: socials?.map((s) => s.network) ?? [] },
    { set: { role: "creator", city: profile.city, categories: profile.categories } },
  );
  const created = await getMyCreator(user);
  pushIfReadyForReview(created);
  return created;
}

export async function updateMyCreator(user: SessionUser, input: CreatorProfileUpdate) {
  const supabase = await createUserClient();
  const me = await getMyCreator(user);
  assertOwnAvatar(user, input.avatar_url);
  const { socials, prices, contact_instagram, contact_phone, ...profile } = input;

  if (Object.keys(profile).length) {
    const { error } = await supabase.from("creators").update(profile).eq("id", me.id);
    if (handleTaken(error)) throw errors.conflict("handle_taken");
    if (error) throw error;
  }
  await saveContacts(supabase, me.id, contact_instagram, contact_phone);
  if (socials) {
    await replaceSocials(supabase, me.id, socials);
    after(() => refreshCreatorSocialStatsQuietly(me.id));
  }
  if (prices) await replacePrices(supabase, me.id, prices);
  const updated = await getMyCreator(user);
  pushIfReadyForReview(updated);
  return updated;
}

type PortfolioRow = {
  id: string;
  url: string;
  network: PortfolioItem["network"];
  title: string | null;
  position: number;
};

type OwnerRow = { owner_handle: string | null };

/**
 * Check a post link and add it to the creator's portfolio: the one way a post enters the portfolio, from
 * the portfolio editor and from a collaboration video (spec "Collaboration video", D3). A share link is
 * resolved first; the post (a Reel, a photo or a carousel) must exist and be public. It may be on any
 * account (founders, 2026-12-28): when it isn't the creator's own or a Collab with them, its account is
 * added to their brands ("Əməkdaşlıq etdiyi brendlər") and the video is linked to it. The linked video is
 * the proof, no verification. Without `folder_ids` it goes into "Ən yaxşı işlər".
 * `forApplication`: the post is the proof for an accepted application, so it must be the creator's own or
 * have them as collaborator (Instagram Collab), and a link already in the portfolio is returned as it is
 * instead of refused.
 */
export async function savePortfolioPost(
  user: SessionUser,
  me: MyCreatorRow,
  item: Pick<PortfolioItem, "url" | "network" | "account" | "shared"> &
    Partial<Pick<PortfolioItem, "title" | "folder_ids" | "brand_ids">>,
  { forApplication = false }: { forApplication?: boolean } = {},
): Promise<{ item: PortfolioRow; created: boolean; age_restricted: boolean }> {
  // A share link from the app (/share/…) only redirects to the post: store the post's own link,
  // so duplicates, ownership and stats work as for any other link.
  let input = item;
  if (item.shared) {
    const url = await resolveInstagramShareLink(item.url);
    if (!url) throw new ApiError(422, "portfolio_share_unresolved", "errors.portfolio_share_unresolved");
    input = { ...item, url, account: null, shared: false };
  }
  const own = me.creator_socials.find((s) => s.network === input.network)?.handle.toLowerCase();
  const notYours = () => new ApiError(422, "portfolio_not_yours", "errors.portfolio_not_yours");

  const existing = me.portfolio_items.find((p) => p.url === input.url);
  if (existing) {
    if (!forApplication) throw errors.conflict("portfolio_duplicate");
    // A brand's post from "Əməkdaşlıqlar" isn't proof that the creator published theirs. Asked again
    // (cached) before refusing: the stored owner can be the creator's previous username.
    const raw = existing.portfolio_item_stats as unknown as OwnerRow | OwnerRow[] | null;
    const owner = (Array.isArray(raw) ? raw[0] : raw)?.owner_handle?.toLowerCase();
    if (own && owner && owner !== own) {
      const again = await checkPost(input.network, input.url);
      if (again.status !== "ok" || !ownsPost(again.value, own)) throw notYours();
    }
    const { id, url, network, title, position } = existing;
    return { item: { id, url, network, title, position }, created: false, age_restricted: false };
  }

  // Gate before saving: things only the post itself can tell us (it's gone, the account is
  // private). Provider outages aren't the creator's fault: save and check later.
  const check = await checkPost(input.network, input.url);
  if (check.status === "not_found")
    throw new ApiError(422, "portfolio_not_found", "errors.portfolio_not_found");
  if (check.status === "private") throw new ApiError(422, "portfolio_private", "errors.portfolio_private");
  // The lookup says whose post it is. The account named in the link isn't enough (a Collab post's link can
  // carry the brand's name), so it only decides when the post can't be read now.
  const owner = (check.status === "ok" ? check.value.owner_handle : input.account)?.toLowerCase();
  const foreign = !!own && (check.status === "ok" ? !ownsPost(check.value, own) : !!owner && owner !== own);
  if (forApplication && foreign) throw notYours();
  // Before the video is saved: this lookup can be slow too, and nothing is half done if it is cut off.
  const brand =
    foreign && owner && input.network === "instagram" ? await brandOfPost(user, me.id, owner) : null;

  const supabase = await createUserClient();
  const position = Math.max(-1, ...me.portfolio_items.map((p) => p.position)) + 1;
  const { data, error } = await supabase
    .from("portfolio_items")
    .insert({
      url: input.url,
      network: input.network,
      title: input.title || null,
      creator_id: me.id,
      position,
    })
    .select("id, url, network, title, position")
    .single();
  if (error) throw error;
  await fileNewItem(supabase, me.id, data.id, {
    folder_ids: input.folder_ids,
    // Found on a brand's page: linked to that brand without asking.
    brand_ids: [...(input.brand_ids ?? []), ...(brand ? [brand] : [])],
  });
  if (check.status === "ok")
    // The item is already saved: a failed stats write is logged and left to the cron, not a 500.
    await savePostStats(data.id, check, own).catch((e) =>
      console.error("[social-stats] post save failed", e),
    );
  else if (check.status === "age_restricted")
    // 18+ posts count as portfolio, without numbers (founders, 2026-12-09): providers can't read
    // them, so no retry now. Ownership can't be checked either; the attempt is noted for the cron.
    await createAdminClient().from("portfolio_item_stats").upsert({
      portfolio_item_id: data.id,
      attempted_at: new Date().toISOString(),
      error: "age_restricted",
    });
  else after(() => refreshPortfolioItemStatsQuietly(data.id));
  pushIfReadyForReview({
    ...me,
    portfolio_items: [...me.portfolio_items, { ...data, portfolio_item_stats: null }],
  });
  return { item: data, created: true, age_restricted: check.status === "age_restricted" };
}

export async function addPortfolioItem(user: SessionUser, item: PortfolioItem) {
  const me = await getMyCreator(user);
  const { item: data, age_restricted } = await savePortfolioPost(user, me, item);
  // The editor tells the creator why this one shows no views.
  return { ...data, age_restricted };
}

export async function removePortfolioItem(user: SessionUser, id: string) {
  const supabase = await createUserClient();
  const me = await getMyCreator(user);
  // A collaboration video linked to this item keeps its link and the last numbers (spec D3).
  await snapshotLinkedPosts(id, me.id);
  // The cover stays: it's stored per post and other creators may link the same one.
  const { error } = await supabase.from("portfolio_items").delete().eq("id", id).eq("creator_id", me.id);
  if (error) throw error;
}

/**
 * Copy the portfolio item's latest numbers and cover into the posts linked to it, before the item goes
 * (the link is then cleared by `on delete set null`, and the numbers stop refreshing). Service role: the
 * post may belong to an application the brand later moved away from accepted, where the creator can no
 * longer write; the item is checked to be this creator's first. Never blocks the removal.
 */
async function snapshotLinkedPosts(itemId: string, creatorId: string) {
  try {
    const admin = createAdminClient();
    const { data: item } = await admin
      .from("portfolio_items")
      .select("id, portfolio_item_stats(views, likes, comments, posted_at, thumbnail_url, fetched_at)")
      .eq("id", itemId)
      .eq("creator_id", creatorId)
      .maybeSingle();
    if (!item) return;
    const raw = item.portfolio_item_stats as unknown as SnapshotStats | SnapshotStats[] | null;
    const st = (Array.isArray(raw) ? raw[0] : raw) ?? null;
    const { error } = await admin
      .from("post_submissions")
      .update({
        views: st?.views ?? null,
        likes: st?.likes ?? null,
        comments: st?.comments ?? null,
        posted_at: st?.posted_at ?? null,
        thumbnail_url: st?.thumbnail_url ?? null,
        stats_at: st?.fetched_at ?? null,
      })
      .eq("portfolio_item_id", itemId);
    // Before the migration no post is linked to an item.
    if (error && !missing(error)) console.warn("[posts] snapshot failed", error.code);
  } catch (e) {
    console.warn("[posts] snapshot failed", e instanceof Error ? e.message : "unknown");
  }
}

type SnapshotStats = {
  views: number | null;
  likes: number | null;
  comments: number | null;
  posted_at: string | null;
  thumbnail_url: string | null;
  fetched_at: string | null;
};

/** The brand still sees at least one of this creator's applications to its listings. */
async function stillSees(brandId: string, creatorId: string) {
  const supabase = await createUserClient();
  const { data, error } = await supabase
    .from("applications")
    .select(
      "result, campaign:campaigns!inner(brand_id, status, deadline), review:application_reviews(status)",
    )
    .eq("creator_id", creatorId)
    .eq("campaign.brand_id", brandId);
  if (error) throw error;
  return data.some((a) => !isHidden(a));
}

/**
 * A creator's contacts for a brand that wants to work with them (founders, 2026-12-23:
 * Instagram and phone; a creator's e-mail is never sent to a brand). Not rejected creators; the caller must be
 * a brand with a brand profile, and the creator must have applied to one of its listings. Contacts are read with the service role (never public) and every
 * reveal is tracked.
 */
export async function getCreatorContactsForBrand(
  user: SessionUser,
  handle: string,
  from: CreatorViewSource = "profile",
) {
  const supabase = await createUserClient();
  const brand = await findMembership(user);
  if (!brand) throw new ApiError(403, "brand_profile_required", "errors.brand_profile_required");

  const db = createAdminClient();
  const { data: creator, error } = await db
    .from("creators")
    .select("id, creator_socials(network, handle), creator_contacts(instagram, phone)")
    .eq("handle", handle.toLowerCase())
    // Pending creators could apply until 2026-12-30; the applicant check below still gates it.
    .neq("review_status", "rejected")
    .maybeSingle();
  if (error) throw error;
  if (!creator) throw errors.notFound("creator");

  // Only for creators who applied to one of this brand's listings (wiki decisions/brand-dashboard, D9):
  // contacts are not a catalogue any brand account can read through.
  const { data: applied, error: appliedError } = await supabase.rpc("creator_applied_to_my_brand", {
    cr: creator.id,
  });
  if (appliedError) throw appliedError;
  // Nor for creators the brand did not accept on listings that are over (application-visibility.ts).
  if (!applied || !(await stillSees(brand.brand_id, creator.id)))
    throw new ApiError(403, "contacts_applicants_only", "errors.contacts_applicants_only");

  const contacts = Array.isArray(creator.creator_contacts)
    ? creator.creator_contacts[0]
    : creator.creator_contacts;
  const instagram =
    contacts?.instagram ?? creator.creator_socials.find((s) => s.network === "instagram")?.handle ?? null;

  await track(user.id, "contact_revealed", { creator_id: creator.id, from });
  signal(user, creator.id, "contacts_opened", null, from);
  return { instagram, phone: contacts?.phone || null };
}
