import "server-only";
import { after } from "next/server";
import type { ApplicationPost, PostLink, PostSeen } from "@/schemas";
import { track } from "@/server/analytics";
import type { SessionUser } from "@/server/auth";
import { missing } from "@/server/db/missing";
import { createAdminClient, createUserClient } from "@/server/db/supabase";
import { denied } from "@/server/http/denied";
import { errors } from "@/server/http/errors";
import { notifyPostSubmitted } from "./brand-notifications";
import { getMyBrand } from "./brands";
import { type LinkedStats, type PostRow, toApplicationPost } from "./application-post";
import { postChatVideo } from "./chats";
import { getMyCreator, savePortfolioPost } from "./creators";

/**
 * The collaboration video (spec "Collaboration video", docs/specs/collab-video.md). After the brand
 * accepted them, the creator sends the link of the Reel or post: it is checked like a portfolio link, added to the
 * portfolio (or the existing item is linked) and stored as the application's one post (D1). The numbers
 * come from the portfolio stats pipeline; the brand's team opening it marks it seen (D4).
 */

type Db = Awaited<ReturnType<typeof createUserClient>>;

const POST_FIELDS =
  "id, application_id, url, created_at, views, likes, comments, posted_at, thumbnail_url, stats_at, portfolio_item_id, seen_by_brand_at";
/** Before the migration: no link to the portfolio, no snapshot, no "seen". */
const LEGACY_POST_FIELDS =
  "id, application_id, url, created_at, views, likes, comments, posted_at, self_reported";

async function readPostRows(db: Db, applicationIds: string[]): Promise<PostRow[]> {
  if (!applicationIds.length) return [];
  const read = (fields: string, ids: string[]) =>
    db
      .from("post_submissions")
      .select(fields)
      .in("application_id", ids)
      .order("created_at", { ascending: false });
  // Ids go in the URL: a brand's whole inbox is read in chunks.
  const chunks: string[][] = [];
  for (let i = 0; i < applicationIds.length; i += 150) chunks.push(applicationIds.slice(i, i + 150));
  let fields = POST_FIELDS;
  const rows: PostRow[] = [];
  for (const ids of chunks) {
    let res = await read(fields, ids);
    if (missing(res.error) && fields === POST_FIELDS) {
      fields = LEGACY_POST_FIELDS;
      res = await read(fields, ids);
    }
    if (res.error) throw res.error;
    rows.push(...((res.data ?? []) as unknown as PostRow[]));
  }
  return rows;
}

/**
 * The posts of these applications, newest first, keyed by application id. Rows are read with the
 * caller's client (RLS: the creator or the brand's team); the linked portfolio stats with the service
 * role (their thumbnail and dates are not granted to other users), only for the posts already read.
 */
export async function readApplicationPosts(db: Db, applicationIds: string[]) {
  const rows = await readPostRows(db, applicationIds);
  const itemIds = [...new Set(rows.map((r) => r.portfolio_item_id).filter((x): x is string => !!x))];
  const items = new Map<string, LinkedStats | null>();
  if (itemIds.length) {
    const { data, error } = await createAdminClient()
      .from("portfolio_items")
      .select("id, portfolio_item_stats(views, likes, comments, posted_at, thumbnail_url, fetched_at)")
      .in("id", itemIds);
    if (error) console.warn("[posts] stats read failed", error.code);
    for (const it of data ?? []) {
      const raw = it.portfolio_item_stats as unknown as LinkedStats | LinkedStats[] | null;
      items.set(it.id, (Array.isArray(raw) ? raw[0] : raw) ?? null);
    }
  }
  const byApplication = new Map<string, ApplicationPost[]>();
  for (const r of rows) {
    const id = r.portfolio_item_id;
    const post = toApplicationPost(r, {
      exists: !!id && items.has(id),
      stats: id ? (items.get(id) ?? null) : null,
    });
    byApplication.set(r.application_id, [...(byApplication.get(r.application_id) ?? []), post]);
  }
  return byApplication;
}

/**
 * The creator sends (or replaces) the video link of an accepted application. 403: not their application,
 * or not accepted. 422: the portfolio link errors (share link, not yours, gone, private).
 */
export async function submitPost(user: SessionUser, input: PostLink): Promise<ApplicationPost> {
  const supabase = await createUserClient();
  const me = await getMyCreator(user);

  const full = await supabase
    .from("applications")
    .select("id, result")
    .eq("id", input.application_id)
    .eq("creator_id", me.id)
    .maybeSingle();
  if (full.error) throw full.error;
  if (!full.data || full.data.result !== "accepted") throw errors.forbidden();
  const applicationId = full.data.id;

  // Into the portfolio first (all the link checks live there); a post already in it is linked as it is.
  // Only the creator's own or Collab posts count here; the portfolio itself also takes brands' posts.
  const { item } = await savePortfolioPost(user, me, input, { forApplication: true });

  const previous = await currentPost(supabase, applicationId);
  let replaced = false;
  if (previous) {
    await replacePost(supabase, previous, item);
    replaced = true;
  } else {
    const inserted = await insertPost(supabase, applicationId, item);
    if (inserted === "exists") {
      // Sent twice at once: the other request made the row; this one replaces it.
      const other = await currentPost(supabase, applicationId);
      if (!other) throw denied("posts.submit.read_other");
      await replacePost(supabase, other, item);
      replaced = true;
    }
  }

  if (replaced) await track(user.id, "post_replaced", { application_id: applicationId });
  else {
    await track(user.id, "post_submitted", { application_id: applicationId });
    // In the chat too, and it answers the brand's request for the link. Never throws.
    await postChatVideo(applicationId, user.id);
    // The brand's team: in "Bildirişlər" and by e-mail (at most one per listing per day). First link only.
    after(() => notifyPostSubmitted(applicationId));
  }

  const [post] = (await readApplicationPosts(supabase, [applicationId])).get(applicationId) ?? [];
  if (!post) throw denied("posts.submit.read_back");
  return post;
}

type Current = { id: string; url: string; portfolio_item_id: string | null };

async function currentPost(db: Db, applicationId: string): Promise<Current | null> {
  const full = await db
    .from("post_submissions")
    .select("id, url, portfolio_item_id")
    .eq("application_id", applicationId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!missing(full.error)) {
    if (full.error) throw full.error;
    return full.data;
  }
  const legacy = await db
    .from("post_submissions")
    .select("id, url")
    .eq("application_id", applicationId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (legacy.error) throw legacy.error;
  return legacy.data ? { ...legacy.data, portfolio_item_id: null } : null;
}

const linkFields = (item: { id: string; url: string }) => ({
  url: item.url,
  portfolio_item_id: item.id,
  self_reported: false,
  // The numbers come from the portfolio item now; the snapshot is taken only when it is removed.
  views: null,
  likes: null,
  comments: null,
  posted_at: null,
  thumbnail_url: null,
  stats_at: null,
});

async function insertPost(db: Db, applicationId: string, item: { id: string; url: string }) {
  const res = await db
    .from("post_submissions")
    .insert({ application_id: applicationId, ...linkFields(item) })
    .select("id")
    .single();
  if (res.error?.code === "23505") return "exists" as const;
  if (res.error?.code === "42501") throw denied("posts.insert", res.error);
  if (!missing(res.error)) {
    if (res.error) throw res.error;
    return "created" as const;
  }
  // Before the migration: no link columns and `views` is required (0, never shown: self_reported false).
  const legacy = await db
    .from("post_submissions")
    .insert({ application_id: applicationId, url: item.url, views: 0, self_reported: false })
    .select("id")
    .single();
  if (legacy.error?.code === "42501") throw denied("posts.insert_legacy", legacy.error);
  if (legacy.error) throw legacy.error;
  return "created" as const;
}

async function replacePost(db: Db, previous: Current, item: { id: string; url: string }) {
  const changed = previous.url !== item.url;
  const res = await db
    .from("post_submissions")
    .update({
      ...linkFields(item),
      // A new video is new to the brand: it waits in Gözləyənlər again.
      ...(changed && { seen_by_brand_at: null, created_at: new Date().toISOString() }),
    })
    .eq("id", previous.id)
    .select("id")
    .maybeSingle();
  if (res.error?.code === "42501") throw denied("posts.replace", res.error);
  if (!missing(res.error)) {
    if (res.error) throw res.error;
    if (!res.data) throw denied("posts.replace"); // RLS: no row to update, e.g. not accepted any more
    return;
  }
  // Before the migration the creator has no update policy on posts: the server swaps the link (the
  // application was checked to be theirs and accepted).
  const legacy = await createAdminClient()
    .from("post_submissions")
    .update({ url: item.url, views: 0, likes: null, comments: null, self_reported: false })
    .eq("id", previous.id);
  if (legacy.error) throw legacy.error;
}

/**
 * Someone on the brand's team opened the video: marked once for the whole team. 404 when the post is
 * not on one of the brand's listings. Before the migration nothing is stored and the mark stays empty.
 */
export async function markPostSeen(user: SessionUser, id: string): Promise<PostSeen> {
  const supabase = await createUserClient();
  const brand = await getMyBrand(user);
  const full = await supabase
    .from("post_submissions")
    .select("id, seen_by_brand_at, application:applications!inner(campaign:campaigns!inner(brand_id))")
    .eq("id", id)
    .eq("application.campaign.brand_id", brand.id)
    .maybeSingle();
  if (missing(full.error)) {
    const legacy = await supabase
      .from("post_submissions")
      .select("id, application:applications!inner(campaign:campaigns!inner(brand_id))")
      .eq("id", id)
      .eq("application.campaign.brand_id", brand.id)
      .maybeSingle();
    if (legacy.error) throw legacy.error;
    if (!legacy.data) throw errors.notFound("post");
    return { id, seen_by_brand_at: null };
  }
  if (full.error) throw full.error;
  if (!full.data) throw errors.notFound("post");
  if (full.data.seen_by_brand_at) return { id, seen_by_brand_at: full.data.seen_by_brand_at };

  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("post_submissions")
    .update({ seen_by_brand_at: now })
    .eq("id", id)
    .is("seen_by_brand_at", null)
    .select("seen_by_brand_at")
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    // Someone else on the team opened it a moment earlier.
    const { data: again } = await supabase
      .from("post_submissions")
      .select("seen_by_brand_at")
      .eq("id", id)
      .maybeSingle();
    return { id, seen_by_brand_at: again?.seen_by_brand_at ?? now };
  }
  await track(user.id, "post_seen", { post_id: id });
  return { id, seen_by_brand_at: data.seen_by_brand_at };
}

/** Brand confirms the post went live. Unused since the collaboration video (D4); kept as it is. */
export async function confirmPost(user: SessionUser, id: string) {
  const supabase = await createUserClient();
  const { data, error } = await supabase
    .from("post_submissions")
    .update({ confirmed_by_brand_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .maybeSingle();
  if (error) throw error;
  if (!data) throw errors.notFound("post"); // RLS: not this brand's post
  await track(user.id, "post_confirmed", { post_id: id });
  return data;
}
