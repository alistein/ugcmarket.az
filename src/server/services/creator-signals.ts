import "server-only";
import { after } from "next/server";
import type { CreatorSignalKind, CreatorViewSource } from "@/schemas";
import { track } from "@/server/analytics";
import type { SessionUser } from "@/server/auth";
import { missing } from "@/server/db/missing";
import { createAdminClient } from "@/server/db/supabase";

/**
 * What brands do that a creator hears about (spec "Creator interest notifications", D1, D8). Recorded
 * right where the action runs, after the response is sent; the interest e-mail and the weekly digest
 * (`creator-interest.ts`) read them. Only a brand member counts: the creator, other creators, signed-out
 * visitors and admins never make a signal. One per brand, creator and kind per 7 days; repeats inside
 * those days add to the row's `times`.
 * Service role: the table is closed to everyone else. Never throws, never slows the action down.
 */

const DEDUPE_MS = 7 * 86_400_000;

/** Records a signal after the response. `user` is whoever did it; anyone but a brand member is ignored. */
export function signal(
  user: SessionUser | null,
  creatorId: string,
  kind: CreatorSignalKind,
  campaignId: string | null = null,
  from?: CreatorViewSource,
) {
  if (!user || user.role !== "brand") return;
  after(() => recordSignal(user.id, creatorId, kind, campaignId, from));
}

export async function recordSignal(
  actorId: string,
  creatorId: string,
  kind: CreatorSignalKind,
  campaignId: string | null = null,
  /** Analytics only: the screen the brand was on (profile page or applicant sheet). */
  from?: CreatorViewSource,
): Promise<boolean> {
  try {
    const admin = createAdminClient();
    const { data: member, error: memberError } = await admin
      .from("brand_members")
      .select("brand_id")
      .eq("profile_id", actorId)
      .maybeSingle();
    if (memberError) throw memberError;
    if (!member) return false;
    const brandId = member.brand_id;

    const since = new Date(Date.now() - DEDUPE_MS).toISOString();
    const { data: recent, error: recentError } = await admin
      .from("creator_signals")
      .select("id")
      .eq("creator_id", creatorId)
      .eq("brand_id", brandId)
      .eq("kind", kind)
      .gte("created_at", since)
      .limit(1);
    // Before the migration: nothing to record.
    if (missing(recentError)) return false;
    if (recentError) throw recentError;
    // Already told this week: no second signal, so no second e-mail. It still counts as one more time
    // (at most once per 30 minutes; before that migration nothing is counted).
    const known = recent[0];
    if (known) {
      const { error: bumpError } = await admin.rpc("bump_creator_signal", { signal: known.id });
      if (bumpError && !missing(bumpError)) console.warn("[signal] not counted", kind, bumpError.code);
      return false;
    }

    // Not from an application: the brand's latest listing this creator applied to, so the e-mail can name it.
    let campaign = campaignId;
    if (!campaign) {
      const { data: app } = await admin
        .from("applications")
        .select("campaign_id, created_at, campaign:campaigns!inner(brand_id)")
        .eq("creator_id", creatorId)
        .eq("campaign.brand_id", brandId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      campaign = app?.campaign_id ?? null;
    }

    const { error } = await admin.from("creator_signals").insert({
      creator_id: creatorId,
      brand_id: brandId,
      actor_id: actorId,
      kind,
      campaign_id: campaign,
    });
    if (error) throw error;
    await track(actorId, "creator_signal_recorded", { kind, creator_id: creatorId, ...(from && { from }) });
    return true;
  } catch (e) {
    console.warn("[signal] not recorded", kind, e instanceof Error ? e.message : "unknown");
    return false;
  }
}

/** "Application opened" for each application a brand member opened for the first time. */
export function signalApplicationsOpened(user: SessionUser, applicationIds: string[]) {
  if (applicationIds.length === 0 || user.role !== "brand") return;
  after(async () => {
    const { data, error } = await createAdminClient()
      .from("applications")
      .select("creator_id, campaign_id")
      .in("id", applicationIds);
    if (error) {
      console.warn("[signal] applications not read", error.code);
      return;
    }
    for (const a of data) await recordSignal(user.id, a.creator_id, "application_opened", a.campaign_id);
  });
}

/** A brand member clicked the creator's Instagram (the one signal the browser reports, D1). */
export async function reportCreatorClick(
  user: SessionUser,
  handle: string,
  kind: "instagram_clicked",
  from: CreatorViewSource = "profile",
) {
  const { data, error } = await createAdminClient()
    .from("creators")
    .select("id")
    .eq("handle", handle.toLowerCase())
    .neq("review_status", "rejected")
    .maybeSingle();
  if (error) throw error;
  // Unknown handle: nothing to record, and nothing to tell the caller either.
  if (data) signal(user, data.id, kind, null, from);
  return { ok: true };
}
