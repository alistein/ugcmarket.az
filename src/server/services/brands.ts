import "server-only";
import { env } from "@/lib/env";
import type { BrandCreateInput, BrandProfileInput, BrandRole } from "@/schemas";
import { track } from "@/server/analytics";
import { notifyNewRegistration } from "@/server/notify";
import type { SessionUser } from "@/server/auth";
import { missing } from "@/server/db/missing";
import { createAdminClient, createPublicClient, createUserClient } from "@/server/db/supabase";
import { errors } from "@/server/http/errors";
import { saveOwnName } from "./people";
import { rejectReasons } from "./review-reasons";

/**
 * The brand the user works in and their role there (wiki decisions/brand-dashboard, "Team access").
 * One user belongs to one brand. null before the brand exists or the invite is accepted.
 */
export async function findMembership(
  user: SessionUser,
): Promise<{ brand_id: string; role: BrandRole } | null> {
  const supabase = await createUserClient();
  const m = await supabase
    .from("brand_members")
    .select("brand_id, role")
    .eq("profile_id", user.id)
    .maybeSingle();
  if (!m.error) return m.data ? { brand_id: m.data.brand_id, role: m.data.role as BrandRole } : null;
  if (!missing(m.error)) throw m.error;
  // Before the team migration (20261211100000) a brand is the account that created it.
  const { data, error } = await supabase.from("brands").select("id").eq("profile_id", user.id).maybeSingle();
  if (error) throw error;
  return data ? { brand_id: data.id, role: "owner" } : null;
}

/**
 * The user's brand with its contacts and `role` (the user's own), or null before setup. A rejected
 * brand also carries `review_reason`: what the admin wrote when sending it back.
 */
export async function findMyBrand(user: SessionUser) {
  const membership = await findMembership(user);
  if (!membership) return null;
  const supabase = await createUserClient();
  const { data, error } = await supabase
    .from("brands")
    .select("*, brand_contacts(instagram, phone, email)")
    .eq("id", membership.brand_id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const review_reason =
    data.review_status === "rejected"
      ? ((await rejectReasons("brand", [data.id])).get(data.id) ?? null)
      : null;
  return { ...data, review_reason, role: membership.role };
}

export async function getMyBrand(user: SessionUser) {
  const brand = await findMyBrand(user);
  if (!brand) throw errors.notFound("brand");
  return brand;
}

/** The brand for an action only its owners may take (profile, contacts, team). */
export async function getMyBrandAsOwner(user: SessionUser) {
  const brand = await getMyBrand(user);
  if (brand.role !== "owner") throw errors.forbidden();
  return brand;
}

/**
 * Only files the user uploaded to our logos bucket (their own folder) are accepted. `current`: the
 * logo the brand already has, which another owner may have uploaded.
 */
function assertOwnLogo(user: SessionUser, url: string | null, current?: string | null) {
  if (!url || url === current) return;
  const prefix = `${env.supabaseUrl}/storage/v1/object/public/logos/${user.id}/`;
  if (!url.startsWith(prefix)) throw errors.validation({ fieldErrors: { logo_url: ["validation.avatar"] } });
}

export async function createMyBrand(user: SessionUser, input: BrandCreateInput) {
  assertOwnLogo(user, input.logo_url);
  const supabase = await createUserClient();
  const { contact_instagram, contact_phone, contact_email, full_name, ...brand } = input;
  await saveOwnName(user, full_name);
  const { data, error } = await supabase
    .from("brands")
    .insert({ ...brand, profile_id: user.id })
    .select("id")
    .single();
  if (error?.code === "23505") throw errors.conflict("brand_exists");
  if (error) throw error;
  const { error: contactError } = await supabase
    .from("brand_contacts")
    .insert({ brand_id: data.id, instagram: contact_instagram, phone: contact_phone, email: contact_email });
  if (contactError) throw contactError;
  await track(
    user.id,
    "brand_profile_completed",
    { brand_id: data.id, category: brand.category },
    { set: { role: "brand", brand_id: data.id, brand_name: brand.name, brand_category: brand.category } },
  );
  await notifyNewRegistration({ kind: "brand", id: data.id, name: brand.name });
  return getMyBrand(user);
}

export async function updateMyBrand(user: SessionUser, input: BrandProfileInput) {
  const me = await getMyBrandAsOwner(user);
  assertOwnLogo(user, input.logo_url, me.logo_url);
  const supabase = await createUserClient();
  const { contact_instagram, contact_phone, contact_email, ...brand } = input;
  const { error } = await supabase.from("brands").update(brand).eq("id", me.id);
  if (error) throw error;
  const { error: contactError } = await supabase
    .from("brand_contacts")
    .upsert({ brand_id: me.id, instagram: contact_instagram, phone: contact_phone, email: contact_email });
  if (contactError) throw contactError;
  return getMyBrand(user);
}

/**
 * An owner deletes the brand (Brend profili, "Brendi sil"). The brand is an entity apart from the people
 * in it: its listings, applications, contacts, team and invites go with it; every member keeps their
 * account and sees the brand setup again. Service role after the owner check: RLS has no delete policy.
 */
export async function deleteMyBrand(user: SessionUser) {
  const brand = await getMyBrandAsOwner(user);
  const admin = createAdminClient();
  const prefix = `${env.supabaseUrl}/storage/v1/object/public/logos/`;
  if (brand.logo_url?.startsWith(prefix))
    await admin.storage.from("logos").remove([brand.logo_url.slice(prefix.length)]);
  const { error } = await admin.from("brands").delete().eq("id", brand.id);
  if (error) throw error;
  await track(
    user.id,
    "brand_deleted",
    { brand_id: brand.id },
    { set: { brand_id: null, brand_name: null } },
  );
}

/**
 * A brand's public page (/brands/<slug>, wiki decisions/seo D3): public fields only. Brands are
 * visible once approved or with a published listing (RLS on the public client). No contacts.
 */
export async function getPublicBrand(slug: string) {
  const { data, error } = await createPublicClient()
    .from("brands")
    .select("id, slug, name, logo_url, category, about")
    .eq("slug", slug.toLowerCase())
    .maybeSingle();
  if (error) throw error;
  return data;
}
