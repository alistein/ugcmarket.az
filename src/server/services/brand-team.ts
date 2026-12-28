import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { after } from "next/server";
import { type BrandRole, INVITE_DAYS, TEAM_MAX, type TeamInviteInput } from "@/schemas";
import { track } from "@/server/analytics";
import type { SessionUser } from "@/server/auth";
import { missing } from "@/server/db/missing";
import { createAdminClient, createPublicClient, createUserClient } from "@/server/db/supabase";
import { sendTeamInvite } from "@/server/emails/team-invite";
import { toEmailLang } from "@/server/emails/shell";
import { denied } from "@/server/http/denied";
import { ApiError, errors } from "@/server/http/errors";
import { notifyTeamJoined } from "./brand-notifications";
import { getMyBrand, getMyBrandAsOwner } from "./brands";
import { memberNames, saveOwnName } from "./people";

/**
 * A brand's team (wiki decisions/brand-dashboard, phase 4): members with a role, and e-mail invites.
 * The brand is an entity; everyone in it, the person who created it included, is a member.
 * `brands.profile_id` is only the brand's account for the admin panel (its e-mails, search, history):
 * always one of the owners, moved to another owner before that person leaves, is demoted or deletes
 * their account, so it never points at someone outside the brand.
 */

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const newToken = () => randomBytes(32).toString("base64url");
const expiry = () => new Date(Date.now() + INVITE_DAYS * 86_400_000).toISOString();

type MemberRow = { profile_id: string; role: string; created_at: string };

async function memberRows(brandId: string): Promise<MemberRow[]> {
  const supabase = await createUserClient();
  const { data, error } = await supabase
    .from("brand_members")
    .select("profile_id, role, created_at")
    .eq("brand_id", brandId)
    .order("created_at");
  if (error) throw error;
  return data;
}

async function pendingInvites(brandId: string) {
  const supabase = await createUserClient();
  const { data, error } = await supabase
    .from("brand_invites")
    .select("id, email, role, created_at, expires_at")
    .eq("brand_id", brandId)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

/** E-mail and last sign-in of the brand's own members. They live in auth, so the service role reads them. */
async function accounts(ids: string[]) {
  const admin = createAdminClient();
  const found = await Promise.all(ids.map((id) => admin.auth.admin.getUserById(id)));
  return new Map(
    found.map((r, i) => [
      ids[i]!,
      { email: r.data.user?.email ?? null, last_sign_in_at: r.data.user?.last_sign_in_at ?? null },
    ]),
  );
}

/** Members and pending invites. Every member sees the list; only owners can change it. */
export async function listTeam(user: SessionUser) {
  const brand = await getMyBrand(user);
  const [rows, invites] = await Promise.all([memberRows(brand.id), pendingInvites(brand.id)]);
  const ids = rows.map((r) => r.profile_id);
  const [who, names] = await Promise.all([accounts(ids), memberNames(ids)]);
  return {
    role: brand.role,
    members: rows.map((r) => ({
      id: r.profile_id,
      name: names.get(r.profile_id) ?? null,
      email: who.get(r.profile_id)?.email ?? null,
      role: r.role as BrandRole,
      joined_at: r.created_at,
      last_sign_in_at: who.get(r.profile_id)?.last_sign_in_at ?? null,
      is_me: r.profile_id === user.id,
    })),
    invites: invites.map((i) => ({ ...i, role: i.role as BrandRole })),
  };
}

async function inviterLang(user: SessionUser) {
  const supabase = await createUserClient();
  const { data } = await supabase.from("profiles").select("locale").eq("id", user.id).maybeSingle();
  return toEmailLang(data?.locale);
}

/** Invites a coworker by e-mail. An earlier pending invite to the same address is replaced. */
export async function inviteMember(user: SessionUser, input: TeamInviteInput) {
  const brand = await getMyBrandAsOwner(user);
  const [rows, invites] = await Promise.all([memberRows(brand.id), pendingInvites(brand.id)]);
  const who = await accounts(rows.map((r) => r.profile_id));
  if ([...who.values()].some((a) => a.email?.toLowerCase() === input.email))
    throw errors.conflict("team_already_member");
  const others = invites.filter((i) => i.email !== input.email);
  if (rows.length + others.length >= TEAM_MAX) throw errors.conflict("team_full");

  const supabase = await createUserClient();
  const now = new Date().toISOString();
  const same = invites.filter((i) => i.email === input.email).map((i) => i.id);
  if (same.length) {
    const { error } = await supabase.from("brand_invites").update({ revoked_at: now }).in("id", same);
    if (error) throw error;
  }
  const token = newToken();
  const { data, error } = await supabase
    .from("brand_invites")
    .insert({
      brand_id: brand.id,
      email: input.email,
      role: input.role,
      token_hash: hashToken(token),
      invited_by: user.id,
      expires_at: expiry(),
    })
    .select("id, email, role, created_at, expires_at")
    .single();
  if (error) throw error;
  const sent = await sendTeamInvite({
    to: input.email,
    lang: await inviterLang(user),
    brand: brand.name,
    inviter: user.email,
    token,
  });
  await track(user.id, "brand_member_invited", { brand_id: brand.id, role: input.role, sent });
  return { ...data, role: data.role as BrandRole };
}

async function ownInvite(user: SessionUser, id: string) {
  const brand = await getMyBrandAsOwner(user);
  const supabase = await createUserClient();
  const { data, error } = await supabase
    .from("brand_invites")
    .select("id, email, role, accepted_at, revoked_at")
    .eq("id", id)
    .eq("brand_id", brand.id)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw errors.notFound("invite");
  if (data.accepted_at || data.revoked_at) throw errors.conflict("invite_closed");
  return { brand, invite: data, supabase };
}

/** A new link (the old one stops working) and a new e-mail, valid for another 7 days. */
export async function resendInvite(user: SessionUser, id: string) {
  const { brand, invite, supabase } = await ownInvite(user, id);
  const token = newToken();
  const { data, error } = await supabase
    .from("brand_invites")
    .update({ token_hash: hashToken(token), expires_at: expiry() })
    .eq("id", id)
    .select("id, email, role, created_at, expires_at")
    .single();
  if (error) throw error;
  await sendTeamInvite({
    to: invite.email,
    lang: await inviterLang(user),
    brand: brand.name,
    inviter: user.email,
    token,
  });
  return { ...data, role: data.role as BrandRole };
}

export async function cancelInvite(user: SessionUser, id: string) {
  const { supabase } = await ownInvite(user, id);
  const { error } = await supabase
    .from("brand_invites")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

/**
 * Before `leaving` stops being an owner: the brand must keep one, and if they are the main owner
 * (`brands.profile_id`) that place goes to another owner. Service role: the column is not the user's to write.
 */
async function handOver(brand: { id: string; profile_id: string }, rows: MemberRow[], leaving: string) {
  const heir = rows.find((r) => r.role === "owner" && r.profile_id !== leaving);
  if (!heir) throw errors.conflict("team_last_owner");
  if (brand.profile_id !== leaving) return;
  const { error } = await createAdminClient()
    .from("brands")
    .update({ profile_id: heir.profile_id })
    .eq("id", brand.id);
  if (error) throw error;
}

export async function updateMemberRole(user: SessionUser, memberId: string, role: BrandRole) {
  const brand = await getMyBrandAsOwner(user);
  const rows = await memberRows(brand.id);
  const target = rows.find((r) => r.profile_id === memberId);
  if (!target) throw errors.notFound("member");
  if (target.role === role) return { id: memberId, role };
  if (role === "member") await handOver(brand, rows, memberId);
  const supabase = await createUserClient();
  const { error } = await supabase
    .from("brand_members")
    .update({ role })
    .eq("brand_id", brand.id)
    .eq("profile_id", memberId);
  if (error) throw error;
  return { id: memberId, role };
}

/** An owner removes a member, or a member leaves. The last owner stays. */
export async function removeMember(user: SessionUser, memberId: string) {
  const brand = await getMyBrand(user);
  if (memberId !== user.id && brand.role !== "owner") throw errors.forbidden();
  const rows = await memberRows(brand.id);
  const target = rows.find((r) => r.profile_id === memberId);
  if (!target) throw errors.notFound("member");
  if (target.role === "owner") await handOver(brand, rows, memberId);
  const supabase = await createUserClient();
  const { error } = await supabase
    .from("brand_members")
    .delete()
    .eq("brand_id", brand.id)
    .eq("profile_id", memberId);
  if (error) throw error;
}

/**
 * Account deletion with a team (D6): a sole member deletes the brand with the account, as before
 * (returns true: the brand's files go too). With coworkers the brand stays: a member just leaves, an
 * owner needs another owner to hand the brand to.
 */
export async function leaveBrandBeforeDelete(user: SessionUser): Promise<boolean> {
  const brand = await getMyBrand(user).catch(() => null);
  if (!brand) return true;
  const rows = await memberRows(brand.id);
  if (rows.length <= 1) return true;
  if (brand.role === "owner") {
    await handOver(brand, rows, user.id).catch((e) => {
      throw e instanceof ApiError && e.code === "team_last_owner" ? errors.conflict("team_owner_delete") : e;
    });
  }
  return false;
}

const maskEmail = (email: string) => {
  const [name = "", domain = ""] = email.split("@");
  return `${name.slice(0, 2)}${"•".repeat(Math.max(1, Math.min(6, name.length - 2)))}@${domain}`;
};

/** What the invite page shows to anyone with the link: the brand and whether the link still works. */
export async function getInvite(token: string) {
  const { data, error } = await createPublicClient().rpc("brand_invite_preview", { h: hashToken(token) });
  if (error) throw error;
  const row = data[0];
  if (!row) throw errors.notFound("invite");
  return {
    brand_name: row.brand_name,
    logo_url: row.logo_url,
    email: maskEmail(row.email),
    role: row.role as BrandRole,
    state: row.state as "valid" | "expired" | "revoked" | "accepted",
  };
}

const ACCEPT_ERRORS: Record<string, [number, string]> = {
  invite_not_found: [404, "invite_not_found"],
  invite_expired: [409, "invite_expired"],
  invite_wrong_email: [403, "invite_wrong_email"],
  invite_other_role: [409, "invite_other_role"],
  invite_has_brand: [409, "invite_has_brand"],
  team_full: [409, "team_full"],
};

/** Joins the brand. The rules live in accept_brand_invite() so they hold in one transaction. */
export async function acceptInvite(user: SessionUser, token: string, full_name?: string) {
  const supabase = await createUserClient();
  const { data, error } = await supabase.rpc("accept_brand_invite", { h: hashToken(token) });
  if (error) {
    const known = ACCEPT_ERRORS[error.message];
    if (known) throw new ApiError(known[0], known[1], `errors.${known[1]}`);
    if (error.code === "42501") throw denied("team.accept_invite", error);
    throw error;
  }
  return joined(user, data, full_name);
}

/** After either way of accepting: the person's name, the news for the team, analytics. */
async function joined(user: SessionUser, brand_id: string, full_name?: string) {
  await saveOwnName(user, full_name);
  // The rest of the team: in "Bildirişlər" and by e-mail, after the response is sent.
  after(() => notifyTeamJoined(brand_id, user.id));
  await track(user.id, "brand_member_joined", { brand_id }, { set: { role: "brand", brand_id } });
  return { brand_id };
}

/**
 * Live invites for the signed-in account's own e-mail, for someone who arrived without the invite link
 * (onboarding). my_brand_invites() answers only for an address the person has proven to own.
 */
export async function listMyInvites() {
  const supabase = await createUserClient();
  const { data, error } = await supabase.rpc("my_brand_invites");
  if (error) {
    // Before the migration (20261230130000) nobody is offered an invite here; the link still works.
    if (missing(error)) return [];
    throw error;
  }
  return data.map((i) => ({ ...i, role: i.role as BrandRole }));
}

/** Joins by invite id instead of the link's token. accept_my_brand_invite() ends in accept_brand_invite(). */
export async function acceptMyInvite(user: SessionUser, id: string, full_name?: string) {
  const supabase = await createUserClient();
  const { data, error } = await supabase.rpc("accept_my_brand_invite", { invite: id });
  if (error) {
    const known = ACCEPT_ERRORS[error.message];
    if (known) throw new ApiError(known[0], known[1], `errors.${known[1]}`);
    if (error.code === "42501") throw denied("team.accept_my_invite", error);
    if (missing(error)) throw errors.notImplemented();
    throw error;
  }
  return joined(user, data, full_name);
}
