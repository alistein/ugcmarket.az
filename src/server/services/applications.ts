import "server-only";
import { missing } from "@/server/db/missing";
import { after } from "next/server";
import { track } from "@/server/analytics";
import type { SessionUser } from "@/server/auth";
import { createAdminClient, createUserClient } from "@/server/db/supabase";
import {
  APPLICATION_NOTE_MIN as NOTE_MIN,
  type ApplicationInput,
  type ApplicationResult,
  type Deliverable,
  shownSelection,
} from "@/schemas";
import { errors } from "@/server/http/errors";
import { hiddenAmong } from "./application-visibility";
import { buildProgress, type ProgressSignal } from "./application-progress";
import { notifyNewApplication } from "./brand-notifications";
import { bakuToday, creatorFollowers, getOwnCampaign, isBelowApplyLevel, isBelowMin } from "./campaigns";
import { getMyCreator, liveCompleteness } from "./creators";
import { readApplicationPosts } from "./posts";
import { selectionCounts } from "./selection-counts";

/**
 * Creator applies → application is logged → brand contact is revealed.
 * The deal itself happens off-platform (Instagram). See wiki: off-platform-deal-model.
 * On a "bid" listing the creator also names their price (sealed: only the brand sees it).
 */
export async function apply(
  user: SessionUser,
  campaignId: string,
  { message, bid_amount }: ApplicationInput,
) {
  const supabase = await createUserClient();
  const creator = await getMyCreator(user);
  // Only approved creators apply (founders, 2026-12-30). What a pending one sent before the rule stays, so
  // that case is checked below, with the new applications.
  if (creator.review_status === "rejected") throw errors.forbidden();

  const { data: campaign } = await supabase
    .from("campaigns")
    .select("id, brand_id, status, min_followers, network, compensation_type, deadline")
    .eq("id", campaignId)
    .eq("status", "published")
    .maybeSingle();
  if (!campaign) throw errors.notFound("campaign");
  // Past its deadline: off the board, and no new applications (showing contacts again is fine).
  const ended = !!campaign.deadline && campaign.deadline < bakuToday();

  const isBid = campaign.compensation_type === "bid";

  const { data: existing } = await supabase
    .from("applications")
    .select("id")
    .eq("campaign_id", campaignId)
    .eq("creator_id", creator.id)
    .maybeSingle();

  let applicationId = existing?.id;
  if (!applicationId) {
    if (ended) throw errors.conflict("campaign_ended");
    // A full profile is needed to apply (Profile completion nudges, D7); the e-mails say so.
    if (liveCompleteness(creator) < 100) throw errors.conflict("profile_incomplete");
    if (creator.review_status !== "approved") throw errors.conflict("creator_not_approved");
    // A bid is set once, with the application; showing the contacts again needs no bid.
    if (isBid && !bid_amount)
      throw errors.validation({ formErrors: [], fieldErrors: { bid_amount: ["validation.bidRequired"] } });
    // One level under the minimum followers: they may still apply, but must tell the brand why they
    // fit. Lower than that they cannot (founders, 2026-12-30).
    if (campaign.min_followers > 0) {
      const followers = await creatorFollowers(creator.id, campaign.network);
      if (isBelowApplyLevel(followers, campaign.min_followers)) throw errors.conflict("followers_too_low");
      if (isBelowMin(followers, campaign.min_followers) && (message?.trim().length ?? 0) < NOTE_MIN)
        throw errors.validation({ formErrors: [], fieldErrors: { message: ["validation.noteMin"] } });
    }
    const { data, error } = await supabase
      .from("applications")
      .insert({
        campaign_id: campaignId,
        creator_id: creator.id,
        message: message?.trim() || null,
        bid_amount: isBid ? bid_amount : null,
        contact_revealed_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (error) throw error;
    applicationId = data.id;
    await track(user.id, "application_created", {
      campaign_id: campaignId,
      brand_id: campaign.brand_id,
      compensation_type: campaign.compensation_type,
      ...(isBid && { bid_amount }),
    });
    // The team members who turned this e-mail on get it, after the response is sent.
    after(() => notifyNewApplication(campaignId));
  }

  // Contacts are private (RLS); read with service role only after the application exists.
  // Creators get the brand's Instagram only. Phone and email are personal (often an employee's
  // own) and never leave the server (founders, 2026-11-24).
  const { data: contact } = await createAdminClient()
    .from("brand_contacts")
    .select("instagram")
    .eq("brand_id", campaign.brand_id)
    .maybeSingle();
  await track(user.id, "contact_revealed", { campaign_id: campaignId });

  return { application_id: applicationId, already_applied: Boolean(existing), contact };
}

/** Brand sees applicants of its own campaign, with the creators' Instagram (never phone or e-mail). */
export async function listApplicants(user: SessionUser, campaignId: string) {
  await getOwnCampaign(user, campaignId);
  const supabase = await createUserClient();
  const { data: rows, error } = await supabase
    .from("applications")
    .select(
      "id, message, bid_amount, created_at, creator:creators(id, handle, display_name, avatar_url, gender, birth_year, city, categories, skills, shoot_options, creator_socials(network, handle, followers, avg_views), creator_social_stats(network, handle, followers, avg_views, avg_likes, fetched_at)), post_submissions(*)",
    )
    .eq("campaign_id", campaignId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  // Once the listing is over the brand sees only the creators it accepted.
  const hidden = await hiddenAmong(rows.map((a) => a.id));
  const data = rows.filter((a) => !hidden.has(a.id));

  const creatorIds = data.map((a) => a.creator?.id).filter((x): x is string => Boolean(x));
  const { data: contacts } = await createAdminClient()
    .from("creator_contacts")
    .select("creator_id, instagram")
    .in("creator_id", creatorIds.length ? creatorIds : ["00000000-0000-0000-0000-000000000000"]);
  const byId = new Map((contacts ?? []).map((c) => [c.creator_id, c]));
  await track(user.id, "applicants_viewed", { campaign_id: campaignId, applicants: data.length });

  return data.map((a) => ({ ...a, contact: a.creator ? (byId.get(a.creator.id) ?? null) : null }));
}

/**
 * The creator's own applications, newest first. The brand's decision shows only as the result (accepted,
 * or declined with its reason and note); the team's private status and note are never selected.
 * The listing and its brand are read with the service role for these application ids only, so a closed,
 * paused or past-deadline listing still shows its title and brand (spec "Collaboration video", D6).
 * Accepted only: the brand's Instagram and the listing's terms (never phone or e-mail), and the video.
 */
export async function listMyApplications(user: SessionUser) {
  const supabase = await createUserClient();
  const creator = await getMyCreator(user);
  const FIELDS = "id, campaign_id, bid_amount, created_at";
  const read = (fields: string) =>
    supabase
      .from("applications")
      .select(fields)
      .eq("creator_id", creator.id)
      .order("created_at", { ascending: false });
  const full = await read(`${FIELDS}, result, result_reason, result_note, result_at`);
  // Before the migration: no results yet.
  const { data, error } = missing(full.error) ? await read(FIELDS) : full;
  if (error) throw error;
  const rows = (data as unknown as MyApplicationRow[]).map((a) => ({
    result: null,
    result_reason: null,
    result_note: null,
    result_at: null,
    ...a,
  }));
  const ids = rows.map((a) => a.id);
  const campaignIds = [...new Set(rows.map((a) => a.campaign_id))];
  const declinedIn = [...new Set(rows.filter((a) => a.result === "declined").map((a) => a.campaign_id))];
  const [listings, posts, facts, counts] = await Promise.all([
    myListings(campaignIds),
    readApplicationPosts(supabase, ids),
    progressFacts(creator.id, ids),
    selectionCounts(declinedIn),
  ]);
  const today = bakuToday();
  return rows.map(({ campaign_id, ...a }) => {
    const c = listings.get(campaign_id);
    const accepted = a.result === "accepted";
    const open = c?.status === "published" && (!c.deadline || c.deadline >= today);
    const campaign: MyApplicationCampaign | null = c
      ? {
          id: c.id,
          title: c.title,
          status: c.status,
          deadline: c.deadline,
          compensation_type: c.compensation_type,
          currency: c.currency,
          brand: c.brand
            ? {
                name: c.brand.name,
                logo_url: c.brand.logo_url,
                instagram: accepted ? c.brand.instagram : null,
              }
            : null,
          // The terms the creator agreed to work on: only once the brand accepted them.
          compensation_value: accepted ? c.compensation_value : null,
          gift_type: accepted ? c.gift_type : null,
          compensation_details: accepted ? c.compensation_details : null,
          deliverables: accepted ? c.deliverables : null,
          requirements: accepted ? c.requirements : null,
        }
      : null;
    return {
      ...a,
      campaign,
      post: accepted ? (posts.get(a.id)?.[0] ?? null) : null,
      // Declined: how the listing's selection went (numbers only when they say something).
      selection:
        a.result === "declined"
          ? shownSelection(counts.get(campaign_id)?.applied ?? 0, counts.get(campaign_id)?.chosen ?? 0)
          : null,
      progress: buildProgress(
        {
          created_at: a.created_at,
          result: a.result,
          result_at: a.result_at,
          brand_id: c?.brand_id ?? null,
          brand_approved: c?.brand?.approved ?? false,
          listing_open: open,
          seen_at: facts.seen.get(a.id) ?? null,
        },
        facts.signals,
      ),
    };
  });
}

type MyApplicationRow = {
  id: string;
  campaign_id: string;
  bid_amount: number | null;
  created_at: string;
  result?: ApplicationResult | null;
  result_reason?: string | null;
  result_note?: string | null;
  result_at?: string | null;
};

type MyApplicationCampaign = {
  id: string;
  title: string | null;
  status: string;
  deadline: string | null;
  compensation_type: string;
  currency: string;
  brand: { name: string; logo_url: string | null; instagram: string | null } | null;
  compensation_value: number | null;
  gift_type: string | null;
  compensation_details: string | null;
  deliverables: Deliverable[] | null;
  requirements: string | null;
};

type MyListing = {
  id: string;
  brand_id: string;
  title: string | null;
  status: string;
  deadline: string | null;
  compensation_type: string;
  currency: string;
  compensation_value: number | null;
  gift_type: string;
  compensation_details: string | null;
  deliverables: Deliverable[];
  requirements: string | null;
  brand: { name: string; logo_url: string | null; approved: boolean; instagram: string | null } | null;
};

/**
 * The listings of the creator's own applications, whatever their status (RLS would hide closed, paused
 * and draft ones). Service role, called only with the campaign ids of the creator's applications. The
 * brand's Instagram comes from `brand_contacts` as in `apply()`; the caller keeps it for accepted only.
 */
async function myListings(campaignIds: string[]) {
  const out = new Map<string, MyListing>();
  if (!campaignIds.length) return out;
  const { data, error } = await createAdminClient()
    .from("campaigns")
    .select(
      "id, brand_id, title, status, deadline, compensation_type, currency, compensation_value, gift_type, compensation_details, deliverables, requirements, brand:brands(name, logo_url, review_status, brand_contacts(instagram))",
    )
    .in("id", campaignIds);
  if (error) throw error;
  for (const c of data) {
    const b = c.brand;
    const contacts = b?.brand_contacts as
      { instagram: string | null } | { instagram: string | null }[] | null;
    const instagram = (Array.isArray(contacts) ? contacts[0] : contacts)?.instagram ?? null;
    out.set(c.id, {
      id: c.id,
      brand_id: c.brand_id,
      title: c.title,
      status: c.status,
      deadline: c.deadline,
      compensation_type: c.compensation_type,
      currency: c.currency,
      compensation_value: c.compensation_value,
      gift_type: c.gift_type,
      compensation_details: c.compensation_details,
      deliverables: (Array.isArray(c.deliverables) ? c.deliverables : []) as unknown as Deliverable[],
      requirements: c.requirements,
      brand: b
        ? { name: b.name, logo_url: b.logo_url, approved: b.review_status === "approved", instagram }
        : null,
    });
  }
  return out;
}

/** The creator's signals with their counts; without the counts before that migration. */
async function readSignals(creatorId: string) {
  const signals = () => createAdminClient().from("creator_signals");
  const counted = await signals()
    .select("brand_id, kind, created_at, times")
    .eq("creator_id", creatorId)
    .in("kind", PROGRESS_SIGNALS);
  if (!missing(counted.error)) return counted;
  return signals()
    .select("brand_id, kind, created_at")
    .eq("creator_id", creatorId)
    .in("kind", PROGRESS_SIGNALS);
}

const PROGRESS_SIGNALS = ["profile_viewed", "contacts_opened", "instagram_clicked"] as const;

/**
 * What the brands did with the creator's applications, for `buildProgress`. Service role: the creator
 * cannot read these tables. Only `seen_at` of a review is selected: the team's status and note stay
 * private. A failed or missing read leaves every application at "sent"; the list still loads.
 */
async function progressFacts(creatorId: string, applicationIds: string[]) {
  const facts = {
    seen: new Map<string, string>(),
    signals: [] as ProgressSignal[],
  };
  if (!applicationIds.length) return facts;
  const admin = createAdminClient();
  const [reviews, signals] = await Promise.all([
    admin
      .from("application_reviews")
      .select("application_id, seen_at")
      .in("application_id", applicationIds)
      .not("seen_at", "is", null),
    readSignals(creatorId),
  ]);
  for (const r of [reviews, signals]) {
    if (r.error && !missing(r.error)) console.warn("[application progress] read failed", r.error.code);
  }
  for (const r of reviews.data ?? []) if (r.seen_at) facts.seen.set(r.application_id, r.seen_at);
  facts.signals = (signals.data ?? []) as ProgressSignal[];
  return facts;
}
