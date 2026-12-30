import "server-only";
import type { ApplicationResult, ApplicationReviewInput, BrandApplicationStatus } from "@/schemas";
import { isApplicationResult } from "@/schemas";
import { track } from "@/server/analytics";
import type { SessionUser } from "@/server/auth";
import { createAdminClient, createUserClient } from "@/server/db/supabase";
import { errors } from "@/server/http/errors";
import { missing } from "@/server/db/missing";
import { hiddenAmong, hiddenReason, isOver } from "./application-visibility";
import { clearResult, type SavedResult, tellResult } from "./application-results";
import { readApplicationPosts } from "./posts";
import { signalApplicationsOpened } from "./creator-signals";
import { getMyBrand } from "./brands";
import { bakuToday } from "./campaigns";
import type { BrandPeriod } from "@/schemas";

/**
 * The brand dashboard's inbox and home (wiki decisions/brand-dashboard, phase 3).
 * `application_reviews` holds the team's private status, note and "seen" mark per application; a missing
 * row means new and not opened. `campaign_daily_views` holds listing views per Baku day.
 */

const CREATOR =
  "id, handle, display_name, avatar_url, gender, birth_year, city, categories, skills, shoot_options, creator_socials(network, handle, followers, avg_views), creator_social_stats(network, handle, followers, avg_views, avg_likes, fetched_at)";

type Review = { status: string; note: string | null; seen_at: string | null } | null;
const reviewFields = (r: Review | Review[] | undefined) => {
  const one = Array.isArray(r) ? (r[0] ?? null) : (r ?? null);
  return {
    brand_status: (one?.status ?? "new") as BrandApplicationStatus,
    brand_note: one?.note ?? null,
    brand_seen_at: one?.seen_at ?? null,
  };
};

/**
 * Every application to the brand's listings, newest first, with the creator, their contacts (the brand
 * may reach its applicants: off-platform deal model) and the team's review. The dashboard filters, sorts
 * and pages this list in the browser: a brand has tens of applications, not thousands.
 * Once a listing is over only its accepted creators are sent; the others are rows with the reason and nothing
 * about the person (`hidden`, application-visibility.ts).
 */
export async function listBrandApplications(user: SessionUser) {
  const supabase = await createUserClient();
  const brand = await getMyBrand(user);
  const FIELDS =
    `id, message, bid_amount, created_at, campaign:campaigns!inner(id, title, category, compensation_type, published_at, brand_id, status, deadline), creator:creators(${CREATOR})` as const;
  const WITH_REVIEW = `${FIELDS}, review:application_reviews(status, note, seen_at)` as const;
  // `result`: what the creator was told. It differs from the team's status when telling them failed.
  const WITH_RESULT = `${WITH_REVIEW}, result, result_reason` as const;
  const mine = <
    Q extends {
      eq: (c: string, v: string) => Q;
      order: (c: string, o: { ascending: boolean }) => Q;
      limit: (n: number) => Q;
    },
  >(
    q: Q,
  ) => q.eq("campaign.brand_id", brand.id).order("created_at", { ascending: false }).limit(1000);
  const full = await mine(supabase.from("applications").select(WITH_RESULT));
  let rows: (Omit<NonNullable<typeof full.data>[number], "review" | "result" | "result_reason"> & {
    review?: Review | Review[];
    result?: string | null;
    result_reason?: string | null;
  })[];
  if (!missing(full.error)) {
    if (full.error) throw full.error;
    rows = full.data;
  } else {
    // Before the results migration: no `result`. Before the inbox one every application simply reads as new.
    const reviewed = await mine(supabase.from("applications").select(WITH_REVIEW));
    if (!missing(reviewed.error)) {
      if (reviewed.error) throw reviewed.error;
      rows = reviewed.data;
    } else {
      const plain = await mine(supabase.from("applications").select(FIELDS));
      if (plain.error) throw plain.error;
      rows = plain.data;
    }
  }

  const today = bakuToday();
  const hidden = new Map(
    rows.map((a) => [
      a.id,
      hiddenReason(
        { ...reviewFields(a.review), result: a.result, result_reason: a.result_reason },
        a.campaign,
        today,
      ),
    ]),
  );
  const visible = rows.filter((a) => !hidden.get(a.id));

  const creatorIds = [...new Set(visible.map((a) => a.creator?.id).filter((x): x is string => Boolean(x)))];
  const { data: contacts } = creatorIds.length
    ? await createAdminClient()
        .from("creator_contacts")
        .select("creator_id, instagram")
        .in("creator_id", creatorIds)
    : { data: [] };
  const byId = new Map((contacts ?? []).map((c) => [c.creator_id, c]));
  // The video each accepted creator sent (one per application), with its numbers.
  const posts = await readApplicationPosts(
    supabase,
    visible.map((a) => a.id),
  );

  return rows.map(({ review, campaign, ...a }) => {
    const listing = {
      id: campaign.id,
      title: campaign.title,
      compensation_type: campaign.compensation_type,
      published_at: campaign.published_at,
      over: isOver(campaign, today),
    };
    const reason = hidden.get(a.id) ?? null;
    if (reason)
      return {
        id: a.id,
        created_at: a.created_at,
        ...(a.result !== undefined && { result: a.result }),
        hidden: reason,
        campaign: listing,
        message: null,
        bid_amount: null,
        creator: null,
        contact: null,
        posts: [],
        brand_status: "declined" as const,
        brand_note: null,
        // Nobody can open it any more, so it never counts as unseen.
        brand_seen_at: a.created_at,
      };
    return {
      ...a,
      hidden: null,
      posts: posts.get(a.id) ?? [],
      campaign: listing,
      contact: a.creator
        ? {
            instagram: byId.get(a.creator.id)?.instagram ?? null,
          }
        : null,
      ...reviewFields(review),
    };
  });
}

/** The application, if it belongs to one of the brand's listings (RLS + the brand filter). */
async function ownApplicationIds(user: SessionUser, ids: string[]) {
  const supabase = await createUserClient();
  const brand = await getMyBrand(user);
  const { data, error } = await supabase
    .from("applications")
    .select("id, campaign:campaigns!inner(brand_id)")
    .in("id", ids)
    .eq("campaign.brand_id", brand.id);
  if (error) throw error;
  return data.map((a) => a.id);
}

/**
 * Status and note. Changing either also marks the application as seen. The note and the private
 * statuses stay with the team; accepted and declined reach the creator (spec "Application results"), so only
 * an approved brand can choose them (409 before anything is saved).
 *
 * Choosing the same again finishes what a failed call left: the creator is told when they were not yet. The
 * two writes go in the order that leaves the brand its button when the second one fails: a result is told
 * after the status, and taken back before it.
 *
 * Once the listing is over nobody can be answered any more (409); an accepted creator can still be declined
 * or noted, but not put back among the undecided ones.
 */
export async function updateApplicationReview(user: SessionUser, id: string, input: ApplicationReviewInput) {
  const [own] = await ownApplicationIds(user, [id]);
  if (!own) throw errors.notFound("application");
  const to = input.brand_status;
  const chosen: ApplicationResult | null = to !== undefined && isApplicationResult(to) ? to : null;
  if (chosen && (await getMyBrand(user)).review_status !== "approved")
    throw errors.conflict("brand_not_approved");
  await assertAnswerable(id, to);

  const supabase = await createUserClient();
  const { data: before, error: readError } = await supabase
    .from("application_reviews")
    .select("status, seen_at")
    .eq("application_id", id)
    .maybeSingle();
  if (readError) throw readError;
  // Undefined: the call did not touch it.
  let result: SavedResult;
  if (to !== undefined && !chosen) result = await clearResult(id);
  const { data, error } = await supabase
    .from("application_reviews")
    .upsert({
      application_id: id,
      seen_at: before?.seen_at ?? new Date().toISOString(),
      ...(to !== undefined && { status: to, status_by: user.id }),
      ...(input.brand_note !== undefined && { note: input.brand_note }),
    })
    .select("status, note, seen_at")
    .single();
  if (error) throw error;
  // No row before: this is the first time anyone on the team opened it.
  if (!before) signalApplicationsOpened(user, [id]);
  const from = (before?.status ?? "new") as BrandApplicationStatus;
  if (to !== undefined && to !== from)
    await track(user.id, "application_status_changed", { application_id: id, from, to });
  if (chosen)
    ({ result } = await tellResult({
      applicationId: id,
      result: chosen,
      reason: input.decline_reason,
      note: input.decline_note,
      by: user.id,
    }));
  return { id, ...reviewFields(data), ...(result !== undefined && { result }) };
}

/** 409 for an application of a listing that is over, unless it is an accepted one (see above). */
async function assertAnswerable(id: string, to: BrandApplicationStatus | undefined) {
  const supabase = await createUserClient();
  const { data, error } = await supabase
    .from("applications")
    .select("campaign:campaigns!inner(status, deadline)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data || !isOver(data.campaign)) return;
  const undecided = to !== undefined && !isApplicationResult(to);
  if (undecided || (await hiddenAmong([id])).has(id)) throw errors.conflict("application_over");
}

/** Opening an application marks it as seen (once, for the whole brand). */
export async function markApplicationsSeen(user: SessionUser, ids: string[]) {
  const mine = await ownApplicationIds(user, ids);
  const hidden = await hiddenAmong(mine);
  const own = mine.filter((id) => !hidden.has(id));
  if (own.length === 0) return { ids: [] };
  const seen_at = new Date().toISOString();
  const supabase = await createUserClient();
  // Rows that exist were seen already (they are created by this call or by a status change).
  const { data, error } = await supabase
    .from("application_reviews")
    .upsert(
      own.map((application_id) => ({ application_id, seen_at })),
      { onConflict: "application_id", ignoreDuplicates: true },
    )
    .select("application_id");
  if (error) throw error;
  if (data.length) await track(user.id, "applicants_viewed", { applicants: data.length, from: "inbox" });
  // The rows just made are first opens: the creator hears about them (spec "Creator interest").
  signalApplicationsOpened(
    user,
    data.map((r) => r.application_id),
  );
  return { ids: own, seen_at };
}

const DAY = 86_400_000;
/**
 * Views per listing since it went up, and applications nobody opened yet (for Elanlar). A listing that is over
 * has none: there is nothing left to open.
 */
export async function listingExtras(campaignIds: string[]) {
  const views = new Map<string, number>();
  const unseen = new Map<string, number>();
  if (campaignIds.length === 0) return { views, unseen };
  const supabase = await createUserClient();
  const [v, a] = await Promise.all([
    supabase.from("campaign_daily_views").select("campaign_id, views").in("campaign_id", campaignIds),
    supabase
      .from("applications")
      .select("campaign_id, campaign:campaigns!inner(status, deadline), review:application_reviews(seen_at)")
      .in("campaign_id", campaignIds),
  ]);
  if (v.error && !missing(v.error)) throw v.error;
  for (const r of v.data ?? []) views.set(r.campaign_id, (views.get(r.campaign_id) ?? 0) + r.views);
  if (a.error && !missing(a.error)) throw a.error;
  const today = bakuToday();
  for (const r of a.data ?? []) {
    if (!isOver(r.campaign, today) && !reviewFields(r.review as Review | Review[]).brand_seen_at)
      unseen.set(r.campaign_id, (unseen.get(r.campaign_id) ?? 0) + 1);
  }
  return { views, unseen };
}

/**
 * Each period's dots: how many columns and how many days each covers (up to 15 columns fit the chart).
 * `days`: the period's length; "all" counts everything and draws the last 12 thirty-day stretches.
 */
const PERIOD_SHAPE: Record<BrandPeriod, { count: number; size: number; days: number | null }> = {
  "7d": { count: 7, size: 1, days: 7 },
  "30d": { count: 15, size: 2, days: 30 },
  "90d": { count: 13, size: 7, days: 91 },
  all: { count: 12, size: 30, days: null },
};

/**
 * The home page in one read: four numbers with their series, what needs attention, and the live
 * listings against the creators they need. The newest applications come from the inbox list.
 */
export async function getBrandOverview(user: SessionUser, period: BrandPeriod = "all") {
  const supabase = await createUserClient();
  const brand = await getMyBrand(user);
  const today = bakuToday(new Date());

  const campaigns = await supabase
    .from("campaigns")
    .select("id, title, status, deadline, creators_needed, published_at, archived_at, applications(count)")
    .eq("brand_id", brand.id);
  if (campaigns.error) throw campaigns.error;
  const listings = campaigns.data.map((c) => ({ ...c, applications: c.applications[0]?.count ?? 0 }));
  const ids = listings.map((c) => c.id);

  const [apps, views] = await Promise.all([
    ids.length
      ? supabase
          .from("applications")
          .select("campaign_id, created_at, review:application_reviews(seen_at)")
          .in("campaign_id", ids)
      : { data: [], error: null },
    ids.length
      ? supabase.from("campaign_daily_views").select("day, views").in("campaign_id", ids)
      : { data: [], error: null },
  ]);
  let applications: { campaign_id: string; created_at: string; review?: unknown }[] = apps.data ?? [];
  if (missing(apps.error)) {
    const plain = await supabase
      .from("applications")
      .select("campaign_id, created_at")
      .in("campaign_id", ids);
    if (plain.error) throw plain.error;
    applications = plain.data;
  } else if (apps.error) throw apps.error;
  if (views.error && !missing(views.error)) throw views.error;

  // Applications and views are counted inside the period; open listings and the dots' columns follow
  // it too. Every column ends on a Baku day, the last one today.
  const now = Date.now();
  const shape = PERIOD_SHAPE[period];
  const dayBack = (n: number) => bakuToday(new Date(now - n * DAY));
  const from = shape.days ? dayBack(shape.days - 1) : null;
  const inPeriod = (d: string) => !from || d >= from;
  const buckets = Array.from({ length: shape.count }, (_, i) => {
    const back = (shape.count - 1 - i) * shape.size;
    return { start: dayBack(back + shape.size - 1), end: dayBack(back) };
  });
  const series = <T>(rows: T[], day: (r: T) => string, amount: (r: T) => number = () => 1) =>
    buckets.map((b) =>
      rows.reduce((sum, r) => {
        const d = day(r);
        return d >= b.start && d <= b.end ? sum + amount(r) : sum;
      }, 0),
    );
  const viewRows = views.data ?? [];
  const viewsIn = viewRows.filter((v) => inPeriod(v.day));

  const live = listings.filter((c) => c.status === "published" && !c.archived_at);
  const open = live.filter((c) => !c.deadline || c.deadline >= today);
  const inDays = (d: string | null, n: number) =>
    !!d && d >= today && d <= bakuToday(new Date(now + n * DAY));
  const active = listings.filter((c) => !c.archived_at);
  // Listings open at some point in each column (live now, published by its end, deadline not before its start).
  const openSeries = buckets.map(
    (b) =>
      live.filter(
        (c) =>
          !!c.published_at &&
          bakuToday(new Date(c.published_at)) <= b.end &&
          (!c.deadline || c.deadline >= b.start),
      ).length,
  );
  const appDay = (a: { created_at: string }) => bakuToday(new Date(a.created_at));
  const appsIn = applications.filter((a) => inPeriod(appDay(a)));
  // A listing that is over has nothing left to open.
  const over = new Set(listings.filter((c) => isOver(c, today)).map((c) => c.id));
  const unseenIn = appsIn.filter(
    (a) => !over.has(a.campaign_id) && !reviewFields(a.review as Review | Review[]).brand_seen_at,
  );

  return {
    stats: {
      open_listings: { total: open.length, series: openSeries },
      applications: { total: appsIn.length, series: series(appsIn, appDay) },
      new_applications: { total: unseenIn.length, series: series(unseenIn, appDay) },
      views: {
        total: viewsIn.reduce((sum, v) => sum + v.views, 0),
        series: series(
          viewsIn,
          (v) => v.day,
          (v) => v.views,
        ),
      },
    },
    // Counts only: the page writes the sentence and knows where each row leads. Zero rows are hidden.
    attention: {
      ending_soon: open.filter((c) => inDays(c.deadline, 3)).length,
      rejected: active.filter((c) => c.status === "rejected").length,
      in_review: active.filter((c) => c.status === "pending_review").length,
      no_applications: open.filter(
        (c) => c.applications === 0 && !!c.published_at && now - new Date(c.published_at).getTime() > 7 * DAY,
      ).length,
      drafts: active.filter((c) => c.status === "draft").length,
      brand: brand.review_status === "approved" ? null : brand.review_status,
      first_listing: listings.length === 0,
    },
    open_listings: open
      .map((c) => ({
        id: c.id,
        title: c.title,
        applications: c.applications,
        creators_needed: c.creators_needed,
        deadline: c.deadline,
        published_at: c.published_at,
      }))
      // Newest first: the home page follows the latest listings live.
      .sort((a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? "")),
  };
}

/** One view of a public listing page, on today's Baku day. Never breaks the page. */
export async function countCampaignView(campaignId: string) {
  const { error } = await createAdminClient().rpc("bump_campaign_view", { c: campaignId, d: bakuToday() });
  if (error && !missing(error)) console.error("listing view:", error.message);
}
