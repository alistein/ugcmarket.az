import "server-only";
import { missing } from "@/server/db/missing";
import { after } from "next/server";
import { track } from "@/server/analytics";
import type { SessionUser } from "@/server/auth";
import { createAdminClient, createUserClient } from "@/server/db/supabase";
import { APPLICATION_NOTE_MIN as NOTE_MIN, type ApplicationInput, type ApplicationResult } from "@/schemas";
import { errors } from "@/server/http/errors";
import { buildProgress, type ProgressSignal } from "./application-progress";
import { notifyNewApplication } from "./brand-notifications";
import { bakuToday, creatorFollowers, getOwnCampaign, isBelowMin } from "./campaigns";
import { getMyCreator, liveCompleteness } from "./creators";

/**
 * Creator applies → application is logged → brand contact is revealed.
 * The deal itself happens off-platform (Instagram/phone). See wiki: off-platform-deal-model.
 * On a "bid" listing the creator also names their price (sealed: only the brand sees it).
 */
export async function apply(
  user: SessionUser,
  campaignId: string,
  { message, bid_amount }: ApplicationInput,
) {
  const supabase = await createUserClient();
  const creator = await getMyCreator(user);
  // Approval and applying are separate (founders, 2026-12-08): a pending creator may apply once the
  // profile is full; a rejected one never can.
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
    // A bid is set once, with the application; showing the contacts again needs no bid.
    if (isBid && !bid_amount)
      throw errors.validation({ formErrors: [], fieldErrors: { bid_amount: ["validation.bidRequired"] } });
    // Under the minimum followers: they may still apply, but must tell the brand why they fit.
    if (
      campaign.min_followers > 0 &&
      (message?.trim().length ?? 0) < NOTE_MIN &&
      isBelowMin(await creatorFollowers(creator.id, campaign.network), campaign.min_followers)
    )
      throw errors.validation({ formErrors: [], fieldErrors: { message: ["validation.noteMin"] } });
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
    // The brand's team sees it in "Bildirişlər" and gets an e-mail (at most one per listing per day),
    // after the response is sent.
    const created = data.id;
    after(() => notifyNewApplication(campaignId, created, creator.id));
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

/** Brand sees applicants of its own campaign, with creator contacts. */
export async function listApplicants(user: SessionUser, campaignId: string) {
  await getOwnCampaign(user, campaignId);
  const supabase = await createUserClient();
  const { data, error } = await supabase
    .from("applications")
    .select(
      "id, message, bid_amount, created_at, creator:creators(id, handle, display_name, avatar_url, gender, birth_year, city, categories, skills, shoot_options, creator_socials(network, handle, followers, avg_views), creator_social_stats(network, handle, followers, avg_views, avg_likes, fetched_at)), post_submissions(*)",
    )
    .eq("campaign_id", campaignId)
    .order("created_at", { ascending: false });
  if (error) throw error;

  const creatorIds = data.map((a) => a.creator?.id).filter((x): x is string => Boolean(x));
  const { data: contacts } = await createAdminClient()
    .from("creator_contacts")
    .select("creator_id, instagram, phone")
    .in("creator_id", creatorIds.length ? creatorIds : ["00000000-0000-0000-0000-000000000000"]);
  const byId = new Map((contacts ?? []).map((c) => [c.creator_id, c]));
  await track(user.id, "applicants_viewed", { campaign_id: campaignId, applicants: data.length });

  return data.map((a) => ({ ...a, contact: a.creator ? (byId.get(a.creator.id) ?? null) : null }));
}

/**
 * The creator's own applications, newest first. The brand's decision shows only as the result (accepted,
 * or declined with its reason and note); the team's private status and note are never selected.
 */
export async function listMyApplications(user: SessionUser) {
  const supabase = await createUserClient();
  const creator = await getMyCreator(user);
  const FIELDS =
    "id, bid_amount, created_at, campaign:campaigns(id, title, status, deadline, compensation_type, currency, brand:brands(name, logo_url)), post_submissions(*)";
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
  const facts = await progressFacts(
    creator.id,
    rows.map((a) => a.id),
    rows.flatMap((a) => (a.campaign ? [a.campaign.id] : [])),
  );
  const today = bakuToday();
  return rows.map((a) => {
    const brand = a.campaign ? facts.brands.get(a.campaign.id) : undefined;
    const open = a.campaign?.status === "published" && (!a.campaign.deadline || a.campaign.deadline >= today);
    return {
      ...a,
      progress: buildProgress(
        {
          created_at: a.created_at,
          result: a.result,
          result_at: a.result_at,
          brand_id: brand?.id ?? null,
          brand_approved: brand?.approved ?? false,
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
  created_at: string;
  campaign: { id: string; status: string; deadline: string | null } | null;
  result?: ApplicationResult | null;
  result_at?: string | null;
};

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
async function progressFacts(creatorId: string, applicationIds: string[], campaignIds: string[]) {
  const facts = {
    brands: new Map<string, { id: string; approved: boolean }>(),
    seen: new Map<string, string>(),
    signals: [] as ProgressSignal[],
  };
  if (!applicationIds.length) return facts;
  const admin = createAdminClient();
  const [campaigns, reviews, signals] = await Promise.all([
    admin.from("campaigns").select("id, brand_id, brand:brands(review_status)").in("id", campaignIds),
    admin
      .from("application_reviews")
      .select("application_id, seen_at")
      .in("application_id", applicationIds)
      .not("seen_at", "is", null),
    readSignals(creatorId),
  ]);
  for (const r of [campaigns, reviews, signals]) {
    if (r.error && !missing(r.error)) console.warn("[application progress] read failed", r.error.code);
  }
  for (const c of campaigns.data ?? []) {
    facts.brands.set(c.id, { id: c.brand_id, approved: c.brand?.review_status === "approved" });
  }
  for (const r of reviews.data ?? []) if (r.seen_at) facts.seen.set(r.application_id, r.seen_at);
  facts.signals = (signals.data ?? []) as ProgressSignal[];
  return facts;
}
