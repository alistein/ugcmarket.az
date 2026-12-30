import "server-only";
import { barterValue } from "@/lib/barter-value";
import type { z } from "zod";
import {
  applyFloor,
  CampaignInput,
  type CampaignDraft,
  type CampaignArchiveChange,
  type CampaignFilters,
  type CampaignStatusChange,
  type SocialNetwork,
} from "@/schemas";
import { after } from "next/server";
import { isSeoCategory } from "@/lib/seo";
import { track } from "@/server/analytics";
import type { SessionUser } from "@/server/auth";
import { createAdminClient, createPublicClient, createUserClient } from "@/server/db/supabase";
import { errors } from "@/server/http/errors";
import { inAllLocales, submitToIndexNow } from "@/server/seo/indexnow";
import { findMembership, getMyBrand, getPublicBrand } from "./brands";
import { countCampaignView, listingExtras } from "./brand-inbox";
import { declineUnchosen } from "./application-results";
import { isOver } from "./application-visibility";
import { rejectReasons } from "./review-reasons";

// Pay (compensation_value, compensation_details) is not in these lists on purpose: the public key and
// signed-in users have no grant on the two columns (migration 20261230120000), so naming them, or
// `select("*")`, fails. `readPay` adds them once the viewer may see them.
const BOARD_FIELDS =
  "id, slug, brand_id, title, description, category, network, collaboration_model, deliverables, compensation_type, gift_type, currency, city, min_followers, creators_needed, deadline, published_at, brand:brands(id, slug, name, logo_url, category)";

/** Every column of a listing except pay. */
const LISTING_FIELDS =
  "id, slug, brand_id, title, description, category, network, collaboration_model, deliverables, compensation_type, gift_type, currency, city, min_followers, creators_needed, deadline, requirements, usage_rights, status, published_at, archived_at, created_at, updated_at";

type Pay = { compensation_value: number | null; compensation_details: string | null };
const NO_PAY: Pay = { compensation_value: null, compensation_details: null };

/**
 * Pay by listing id, read with the service role (it bypasses RLS). Call it only after the caller's right
 * to see these listings and their pay is checked. The scope repeats that right in the query: published
 * listings, or the caller's own brand.
 */
async function readPay(scope: { published: string[] } | { brandId: string; id?: string }) {
  const pay = new Map<string, Pay>();
  if ("published" in scope && !scope.published.length) return pay;
  let q = createAdminClient().from("campaigns").select("id, compensation_value, compensation_details");
  if ("published" in scope) q = q.eq("status", "published").in("id", scope.published);
  else {
    q = q.eq("brand_id", scope.brandId);
    if (scope.id) q = q.eq("id", scope.id);
  }
  const { data, error } = await q;
  if (error) throw error;
  data.forEach(({ id, ...p }) => pay.set(id, p));
  return pay;
}

/** Today in Baku (YYYY-MM-DD): deadlines are calendar days there, not UTC. */
export function bakuToday(now = new Date()) {
  return now.toLocaleDateString("en-CA", { timeZone: "Asia/Baku" });
}

/** Who is looking, as far as the board cares. Built once per request. */
export type BoardViewer = {
  user: SessionUser | null;
  /** Set for brand accounts: their own listings show pay, others' don't. */
  brandId: string | null;
  /** Set for creator accounts (for the "Applied" mark and the follower check). */
  creatorId: string | null;
};

export async function boardViewer(user: SessionUser | null): Promise<BoardViewer> {
  if (!user || (user.role !== "brand" && user.role !== "creator"))
    return { user, brandId: null, creatorId: null };
  if (user.role === "brand")
    return { user, brandId: (await findMembership(user))?.brand_id ?? null, creatorId: null };
  const supabase = await createUserClient();
  const { data } = await supabase.from("creators").select("id").eq("profile_id", user.id).maybeSingle();
  return { user, brandId: null, creatorId: data?.id ?? null };
}

export type PayHidden = "signed_out" | "brand" | null;

/**
 * Who sees pay, decided on the server so the numbers never reach a browser that shouldn't
 * have them:
 * - signed-out visitors: no (founders, 2026-11-19), the UI shows a log-in prompt;
 * - brands: only on their own listings, never a competitor's (founders, 2026-11-24, D4);
 * - creators and admins: yes.
 */
function payHidden(row: { brand_id: string }, v: BoardViewer): PayHidden {
  if (!v.user) return "signed_out";
  // brand_id, not the brand join: the join is empty when the brand isn't approved yet.
  return v.user.role === "brand" && row.brand_id !== v.brandId ? "brand" : null;
}

/** Published listings with pay where the viewer may see it. Hidden pay is never read. */
async function withPay<T extends { id: string; brand_id: string }>(rows: T[], v: BoardViewer) {
  const pay = await readPay({ published: rows.filter((r) => !payHidden(r, v)).map((r) => r.id) });
  return rows.map((r) => ({ ...r, ...(pay.get(r.id) ?? NO_PAY), pay_hidden: payHidden(r, v) }));
}

/**
 * Public board: published listings whose deadline is today or later (past ones drop off, D12),
 * newest first. A city filter also keeps "any city" listings. Creators get `applied` per item,
 * brands get `mine`. Page 1 counts as a board view (H3 funnel).
 */
export async function listBoard(f: CampaignFilters, v: BoardViewer, distinctId: string | null = null) {
  let q = createPublicClient()
    .from("campaigns")
    .select(BOARD_FIELDS, { count: "exact" })
    .eq("status", "published")
    .gte("deadline", bakuToday())
    .order("published_at", { ascending: false })
    // The landing picks from the newest 100 (see landingPick); the board pages.
    .range(
      f.source === "landing" ? 0 : (f.page - 1) * f.page_size,
      f.source === "landing" ? 99 : f.page * f.page_size - 1,
    );
  if (f.network) q = q.eq("network", f.network);
  if (f.compensation_type) q = q.eq("compensation_type", f.compensation_type);
  // Both are closed lists (schema), so they're safe inside the filter string.
  if (f.city) q = q.or(`city.eq.${f.city},city.is.null`);
  if (f.category) q = q.eq("category", f.category);
  const { data: rows, count, error } = await q;
  if (error) throw error;
  const data = f.source === "landing" ? landingPick(rows, f.page_size) : rows;

  const applied = new Set<string>();
  if (v.creatorId && data.length) {
    const { data: apps } = await (
      await createUserClient()
    )
      .from("applications")
      .select("campaign_id")
      .eq("creator_id", v.creatorId)
      .in(
        "campaign_id",
        data.map((c) => c.id),
      );
    apps?.forEach((a) => applied.add(a.campaign_id));
  }

  const total = count ?? 0;
  const id = v.user?.id ?? distinctId;
  if (f.page === 1 && id && f.source !== "landing")
    await track(id, "board_viewed", {
      signed_in: !!v.user,
      role: v.user?.role ?? null,
      compensation_type: f.compensation_type ?? null,
      city: f.city ?? null,
      category: f.category ?? null,
      results: total,
    });

  return {
    items: (await withPay(data, v)).map((c) => ({
      ...c,
      // Cards show two lines of it; the full text is on the listing page.
      description: excerpt(c.description),
      barter_value: barterValueOf(c, c.compensation_details),
      applied: applied.has(c.id),
      mine: !!v.brandId && c.brand_id === v.brandId,
    })),
    total,
    page: f.page,
    page_size: f.page_size,
  };
}

/** Landing carousel order: paid first, then bid, then barter, then unpaid (founders, 2026-12-04). */
const LANDING_ORDER = ["money", "bid", "barter", "unpaid"];

/**
 * The landing shows a spread, not one brand's latest batch: newest listing per brand within each
 * pay type, types in LANDING_ORDER. A brand may come back in a later type, but never twice in a row
 * when another brand can go between.
 */
export function landingPick<T extends { brand_id: string; compensation_type: string }>(
  rows: T[],
  max: number,
) {
  const out: T[] = [];
  for (const type of LANDING_ORDER) {
    const seen = new Set<string>();
    const group = rows.filter(
      (r) => r.compensation_type === type && !seen.has(r.brand_id) && seen.add(r.brand_id),
    );
    // Rows come newest first, so each brand's newest listing of this type is kept.
    while (group.length) {
      const prev = out.at(-1)?.brand_id;
      const i = Math.max(
        group.findIndex((r) => r.brand_id !== prev),
        0,
      );
      out.push(...group.splice(i, 1));
    }
  }
  return out.slice(0, max);
}

/**
 * Barter cards show the offer's money value when the brand wrote one ("+100 AZN məhsul hədiyyə"),
 * read from the full description and the offer text. Viewers who may not see pay get only what the
 * public description says (pay hidden: compensation_details is already null).
 */
function barterValueOf(c: { compensation_type: string; description: string | null }, details: string | null) {
  return c.compensation_type === "barter" ? barterValue(c.description, details) : null;
}

/** The start of a listing's description for the card, cut at a word. */
function excerpt(text: string | null, max = 220) {
  const t = text?.replace(/\s+/g, " ").trim();
  if (!t || t.length <= max) return t || null;
  const cut = t.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 40)).trimEnd() + "…";
}

/**
 * A brand's public page: the brand and its open listings (published, deadline ahead), newest
 * first. Pay and the "Applied" / "Yours" marks follow the same rules as the board. null when
 * the brand isn't public.
 */
export async function viewBrandPage(slug: string, v: BoardViewer) {
  const brand = await getPublicBrand(slug);
  if (!brand) return null;
  const { data, error } = await createPublicClient()
    .from("campaigns")
    .select(BOARD_FIELDS)
    .eq("brand_id", brand.id)
    .eq("status", "published")
    .gte("deadline", bakuToday())
    .order("published_at", { ascending: false })
    .limit(50);
  if (error) throw error;

  const applied = new Set<string>();
  if (v.creatorId && data.length) {
    const { data: apps } = await (
      await createUserClient()
    )
      .from("applications")
      .select("campaign_id")
      .eq("creator_id", v.creatorId)
      .in(
        "campaign_id",
        data.map((c) => c.id),
      );
    apps?.forEach((a) => applied.add(a.campaign_id));
  }
  return {
    brand,
    listings: (await withPay(data, v)).map((c) => ({
      ...c,
      description: excerpt(c.description),
      barter_value: barterValueOf(c, c.compensation_details),
      applied: applied.has(c.id),
      mine: !!v.brandId && c.brand_id === v.brandId,
    })),
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Public detail (published only), by slug or by id (links shared before slugs existed).
 * Also used by generateMetadata (no viewer: pay hidden).
 */
export async function getPublicCampaign(
  idOrSlug: string,
  v: BoardViewer = { user: null, brandId: null, creatorId: null },
) {
  const { data, error } = await createPublicClient()
    .from("campaigns")
    .select(`${LISTING_FIELDS}, brand:brands(id, slug, name, logo_url, category)`)
    .eq(UUID.test(idOrSlug) ? "id" : "slug", idOrSlug.toLowerCase())
    .eq("status", "published")
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const [campaign] = await withPay([data], v);
  return { ...campaign!, ended: !!data.deadline && data.deadline < bakuToday() };
}

/**
 * The listing page as a viewer opens it: the public detail, plus for creators whether they're
 * under the listing's minimum followers (one level under: a warning; lower: no applying), and a view event.
 */
export async function viewPublicCampaign(idOrSlug: string, v: BoardViewer, distinctId: string | null = null) {
  const campaign = await getPublicCampaign(idOrSlug, v);
  if (!campaign) return null;

  // The creator's own followers, so the apply dialog can say "you have 24K" next to the minimum.
  let my_followers: number | null = null;
  let below_min_followers = false;
  let below_apply_level = false;
  if (v.creatorId && campaign.min_followers > 0) {
    my_followers = await creatorFollowers(v.creatorId, campaign.network);
    below_min_followers = isBelowMin(my_followers, campaign.min_followers);
    below_apply_level = isBelowApplyLevel(my_followers, campaign.min_followers);
  }

  const who = v.user?.id ?? distinctId;
  if (who) {
    await track(who, "campaign_viewed", {
      campaign_id: campaign.id,
      signed_in: !!v.user,
      role: v.user?.role ?? null,
    });
    // The brand's own view counter (dashboard). The owner looking at their listing does not count, and
    // a visitor without an id (a bot, a prerender) never gets here.
    if (!v.brandId || v.brandId !== campaign.brand_id) await countCampaignView(campaign.id);
  }

  return { ...campaign, my_followers, below_min_followers, below_apply_level };
}

/** Under the listing's minimum (no account on the network counts as under). */
export const isBelowMin = (followers: number | null, min: number) =>
  min > 0 && (followers === null || followers < min);

/** More than one level under the minimum: may not apply at all. No account counts as 0 followers. */
export const isBelowApplyLevel = (followers: number | null, min: number) =>
  (followers ?? 0) < applyFloor(min);

/**
 * A creator's followers on one network: the checked number when it exists for the same handle,
 * otherwise what they entered (same rule as `socialNumbers` in the UI). Largest account wins
 * when they listed several. null = no account on that network.
 */
export async function creatorFollowers(creatorId: string, network: SocialNetwork) {
  const supabase = await createUserClient();
  const [{ data: socials }, { data: stats }] = await Promise.all([
    supabase
      .from("creator_socials")
      .select("handle, followers")
      .eq("creator_id", creatorId)
      .eq("network", network),
    supabase
      .from("creator_social_stats")
      .select("handle, followers, fetched_at")
      .eq("creator_id", creatorId)
      .eq("network", network),
  ]);
  if (!socials?.length) return null;
  return Math.max(
    ...socials.map((s) => {
      const st = stats?.find(
        (x) => x.handle.toLowerCase() === s.handle.toLowerCase() && x.fetched_at && x.followers != null,
      );
      return st?.followers ?? s.followers;
    }),
  );
}

/** Owner view (any status). RLS limits to the brand's own campaigns. */
export async function getOwnCampaign(user: SessionUser, id: string) {
  const supabase = await createUserClient();
  const brand = await getMyBrand(user);
  const { data, error } = await supabase
    .from("campaigns")
    .select(LISTING_FIELDS)
    .eq("id", id)
    .eq("brand_id", brand.id)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw errors.notFound("campaign");
  return { ...data, ...((await readPay({ brandId: brand.id, id })).get(id) ?? NO_PAY) };
}

export async function listMyCampaigns(user: SessionUser) {
  const supabase = await createUserClient();
  const brand = await getMyBrand(user);
  const { data, error } = await supabase
    .from("campaigns")
    // Count of applications, plus the newest three applicants for the avatar stack.
    .select(
      `${LISTING_FIELDS}, applications(count), recent_applicants:applications(created_at, creator:creators(display_name, avatar_url))`,
    )
    .eq("brand_id", brand.id)
    .order("created_at", { ascending: false })
    .order("created_at", { referencedTable: "recent_applicants", ascending: false })
    .limit(3, { referencedTable: "recent_applicants" });
  if (error) throw error;
  // Rejected listings carry the admin's reason (shown in the dashboard's listing sheet).
  const reasons = await rejectReasons(
    "campaign",
    data.filter((c) => c.status === "rejected").map((c) => c.id),
  );
  // The description is cut to two lines, like the board card.
  const extras = await listingExtras(data.map((c) => c.id));
  // Their own brand's listings (getMyBrand checks the membership): the pay of all of them.
  const pay = await readPay({ brandId: brand.id });
  return data.map((c) => ({
    ...c,
    // Over: only the accepted creators are shown, in the inbox (application-visibility.ts).
    recent_applicants: isOver(c) ? [] : c.recent_applicants,
    ...(pay.get(c.id) ?? NO_PAY),
    description: excerpt(c.description),
    barter_value: barterValueOf(c, pay.get(c.id)?.compensation_details ?? null),
    review_reason: reasons.get(c.id) ?? null,
    views: extras.views.get(c.id) ?? 0,
    new_applications: extras.unseen.get(c.id) ?? 0,
  }));
}

/** New listings are always drafts, so they may be half-filled. Publishing is a status change. */
export async function createCampaign(user: SessionUser, input: CampaignDraft) {
  const supabase = await createUserClient();
  const brand = await getMyBrand(user);
  const { data, error } = await supabase
    .from("campaigns")
    .insert({ ...input, brand_id: brand.id }) // status defaults to 'draft' (brands can't set it)
    .select(LISTING_FIELDS)
    .single();
  if (error) throw error;
  await track(user.id, "campaign_created", { campaign_id: data.id, brand_id: brand.id });
  return {
    ...data,
    compensation_value: input.compensation_value ?? null,
    compensation_details: input.compensation_details ?? null,
  };
}

/** Drafts save as they are; any other status must stay a complete listing. */
export async function updateCampaign(user: SessionUser, id: string, input: CampaignDraft) {
  const supabase = await createUserClient();
  const current = await getOwnCampaign(user, id);
  // Closed listings are history (applications point at them); duplicate to reuse one.
  if (current.status === "closed") throw errors.conflict("campaign_closed");
  if (current.archived_at) throw errors.conflict("campaign_archived");
  if (current.status !== "draft") CampaignInput.parse(input); // ZodError → 422 with field errors
  const { data, error } = await supabase
    .from("campaigns")
    .update(input)
    .eq("id", id)
    .select(LISTING_FIELDS)
    .single();
  if (error) throw error;
  // getOwnCampaign checked that the listing is the user's brand's.
  return { ...data, ...((await readPay({ brandId: current.brand_id, id })).get(id) ?? NO_PAY) };
}

/**
 * Brand status changes. "published" goes to admin review first unless the brand is approved.
 * Brands can't write status/published_at directly (column grants), so after the ownership check
 * the change is written with the service role.
 * TODO(founders): decide pre- vs post-moderation (wiki: open-questions).
 */
export async function changeCampaignStatus(
  user: SessionUser,
  id: string,
  { status }: z.infer<typeof CampaignStatusChange>,
) {
  const campaign = await getOwnCampaign(user, id);
  const brand = await getMyBrand(user);

  if (campaign.archived_at) throw errors.conflict("campaign_archived");
  if (status === "published") assertPublishable(campaign);

  let next: string = status;
  if (status === "published") {
    next = brand.review_status === "approved" ? "published" : "pending_review";
  }
  const { data, error } = await createAdminClient()
    .from("campaigns")
    .update({
      status: next as "draft" | "pending_review" | "published" | "paused" | "closed",
      published_at:
        next === "published" ? (campaign.published_at ?? new Date().toISOString()) : campaign.published_at,
    })
    .eq("id", id)
    .eq("brand_id", brand.id)
    .select()
    .single();
  if (error) throw error;

  const listing = {
    campaign_id: id,
    brand_id: brand.id,
    compensation_type: data.compensation_type,
    network: data.network,
    category: data.category,
    city: data.city,
    gift_type: data.gift_type,
  };
  if (next === "published") {
    // H5 (brands come back): a brand's second listing onward is a repeat.
    const { count } = await createAdminClient()
      .from("campaigns")
      .select("id", { count: "exact", head: true })
      .eq("brand_id", brand.id)
      .neq("id", id)
      .not("published_at", "is", null);
    await track(user.id, "campaign_published", {
      ...listing,
      first_publish: !campaign.published_at,
      is_repeat: (count ?? 0) > 0,
    });
  } else if (next === "pending_review") {
    await track(user.id, "campaign_submitted_for_review", listing);
  }
  if (next !== campaign.status)
    await track(user.id, "campaign_status_changed", { ...listing, from: campaign.status, to: next });
  // Went live or came off the board: tell search engines now (after the response).
  if (next !== campaign.status && (next === "published" || campaign.status === "published") && data.slug) {
    const paths = [`/campaigns/${data.slug}`, "/campaigns"];
    if (data.category && isSeoCategory(data.category)) paths.push(`/campaigns/category/${data.category}`);
    if (brand.slug) paths.push(`/brands/${brand.slug}`);
    after(() => submitToIndexNow(inAllLocales(paths)));
  }
  // Closing ends the listing for every creator the brand did not choose: declined, and told by e-mail. Also when
  // it was closed already: the call may finish what a failed one left. Last, so a failure here loses nothing else.
  // A brand that is not approved cannot decline: its applications stay undecided, and once it is approved the
  // same call declines them.
  if (next === "closed" && brand.review_status === "approved") {
    // Already past its deadline: nobody was chosen instead of them, the time ran out.
    const ended = !!campaign.deadline && campaign.deadline < bakuToday();
    await declineUnchosen(user, id, ended ? "expired" : "filled");
  }
  return data;
}

/** Statuses a listing can be archived from: nothing live or waiting on review. */
const ARCHIVABLE = new Set(["draft", "rejected", "closed"]);

/**
 * Archive hides a finished listing from the brand's main list (it keeps its status and its
 * applications); restore brings it back as it was. Live listings are closed first, so nothing
 * on the board disappears silently. Written with the service role (no column grant), like status.
 */
export async function setCampaignArchived(
  user: SessionUser,
  id: string,
  { archived }: z.infer<typeof CampaignArchiveChange>,
) {
  const campaign = await getOwnCampaign(user, id);
  if (archived && !ARCHIVABLE.has(campaign.status)) throw errors.conflict("campaign_not_archivable");
  const { data, error } = await createAdminClient()
    .from("campaigns")
    .update({ archived_at: archived ? (campaign.archived_at ?? new Date().toISOString()) : null })
    .eq("id", id)
    .eq("brand_id", campaign.brand_id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

/** A listing goes live only when complete and its deadline is ahead (drafts may be partial). */
function assertPublishable(campaign: Record<string, unknown>) {
  const check = CampaignInput.safeParse(campaign);
  if (check.success) return;
  const onlyDeadline = check.error.issues.every(
    (i) => i.path[0] === "deadline" && i.message === "validation.deadlinePast",
  );
  throw errors.conflict(onlyDeadline ? "campaign_deadline_passed" : "campaign_incomplete");
}

export async function duplicateCampaign(user: SessionUser, id: string) {
  const c = await getOwnCampaign(user, id);
  // The copy is a new draft: no slug until it's published (the trigger sets it).
  const { id: _id, created_at, updated_at, published_at, status, archived_at, slug, ...rest } = c;
  void _id;
  void slug;
  void archived_at;
  void created_at;
  void updated_at;
  void published_at;
  void status;
  const supabase = await createUserClient();
  const { data, error } = await supabase
    .from("campaigns")
    // Same title (an English "(copy)" suffix reads wrong in az/ru); the copy is a fresh draft.
    .insert(rest)
    .select(LISTING_FIELDS)
    .single();
  if (error) throw error;
  return {
    ...data,
    compensation_value: rest.compensation_value,
    compensation_details: rest.compensation_details,
  };
}
