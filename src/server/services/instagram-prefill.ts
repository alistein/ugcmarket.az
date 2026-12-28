import "server-only";
import type { Json } from "@/types/database";
import { track } from "@/server/analytics";
import { createAdminClient } from "@/server/db/supabase";
import { readProfile } from "./social-cache";
import { refreshCreatorSocialStats } from "./social-stats";

/**
 * Instagram profile prefill (spec: "Instagram profile prefill spec", 2026-12-03).
 * Fills a creator's EMPTY avatar and bio from their Instagram account. A value the creator set
 * is never replaced; the name is required, so it is never prefilled.
 */

type Field = "avatar" | "bio";
export type PrefillResult = {
  status: "filled" | "nothing_empty" | "no_instagram" | "no_data";
  fields: Field[];
};

const BIO_MAX = 600;
const AVATAR_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Copy our shared account photo into the creator's own avatars folder (so assertOwnAvatar accepts it). */
async function copyToAvatars(profileId: string, url: string) {
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  const type = res.headers.get("content-type")?.split(";")[0] ?? "";
  if (!res.ok || !AVATAR_TYPES[type]) throw new Error(`avatar fetch: HTTP ${res.status} ${type}`);
  const path = `${profileId}/ig-${Date.now()}.${AVATAR_TYPES[type]}`;
  const bucket = createAdminClient().storage.from("avatars");
  const { error } = await bucket.upload(path, await res.arrayBuffer(), {
    contentType: type,
    cacheControl: "31536000", // a new photo gets a new path
  });
  if (error) throw error;
  return bucket.getPublicUrl(path).data.publicUrl;
}

/**
 * Fill the creator's empty avatar/bio from the cached Instagram lookup.
 * `fetch`: when the cache is missing (or older than this feature), ask the provider again (paid).
 * `dryRun`: report what would be filled, write nothing.
 */
export async function applyInstagramPrefill(
  creatorId: string,
  opts: { source: "onboarding" | "backfill"; fetch?: boolean; dryRun?: boolean },
): Promise<PrefillResult> {
  const db = createAdminClient();
  const { data: creator, error } = await db
    .from("creators")
    .select("id, profile_id, avatar_url, bio, prefilled_from, creator_socials(network, handle)")
    .eq("id", creatorId)
    .single();
  if (error) throw error;

  const handle = creator.creator_socials.find((s) => s.network === "instagram")?.handle;
  if (!handle) return { status: "no_instagram", fields: [] };
  const empty = { avatar: !creator.avatar_url, bio: !creator.bio?.trim() };
  if (!empty.avatar && !empty.bio) return { status: "nothing_empty", fields: [] };

  let cached = await readProfile("instagram", handle);
  // Cached before bio/photo were read (no "bio" key): only a new lookup has them.
  if ((!cached || !("bio" in cached.value)) && opts.fetch && !opts.dryRun) {
    await refreshCreatorSocialStats(creatorId, { force: true });
    cached = await readProfile("instagram", handle);
  }
  const ig = cached?.value;
  const take = {
    avatar: empty.avatar && !!ig?.avatar_url,
    bio: empty.bio && !!ig?.bio?.trim(),
  };
  const fields = (Object.keys(take) as Field[]).filter((f) => take[f]);
  if (!fields.length) return { status: "no_data", fields: [] };
  if (opts.dryRun) return { status: "filled", fields };

  const filled: Field[] = [];
  if (take.avatar) {
    try {
      const avatar_url = await copyToAvatars(creator.profile_id, ig!.avatar_url!);
      // Only if still empty: the creator may have uploaded one meanwhile.
      const { data } = await db
        .from("creators")
        .update({ avatar_url })
        .eq("id", creatorId)
        .is("avatar_url", null)
        .select("id");
      if (data?.length) filled.push("avatar");
    } catch (e) {
      console.warn(`[instagram-prefill] avatar for creator ${creatorId} failed`, e);
    }
  }
  if (take.bio) {
    const { data } = await db
      .from("creators")
      .update({ bio: ig!.bio!.trim().slice(0, BIO_MAX) })
      .eq("id", creatorId)
      .or("bio.is.null,bio.eq.")
      .select("id");
    if (data?.length) filled.push("bio");
  }
  if (!filled.length) return { status: "no_data", fields: [] };

  const prev = (creator.prefilled_from ?? {}) as Record<string, Json>;
  await db
    .from("creators")
    .update({
      prefilled_from: { ...prev, ...Object.fromEntries(filled.map((f) => [f, "instagram"])) },
    })
    .eq("id", creatorId);
  await track(creator.profile_id, "profile_prefilled", {
    network: "instagram",
    fields: filled,
    source: opts.source,
  });
  return { status: "filled", fields: filled };
}

/** Sign-up: never throws, a failed prefill must not fail profile creation. */
export async function applyInstagramPrefillQuietly(creatorId: string) {
  try {
    return await applyInstagramPrefill(creatorId, { source: "onboarding" });
  } catch (e) {
    console.error("[instagram-prefill] onboarding prefill failed", e);
    return null;
  }
}
