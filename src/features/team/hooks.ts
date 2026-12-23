"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { brandKeys } from "@/features/brands/hooks";
import { meKeys } from "@/features/me/hooks";
import { api } from "@/lib/api-client";
import type { BrandRole, TeamInviteInput } from "@/schemas";

export type TeamMember = {
  /** The member's account id. */
  id: string;
  /** The person's own name; null until they add it (screens show the e-mail then). */
  name: string | null;
  email: string | null;
  role: BrandRole;
  joined_at: string;
  last_sign_in_at: string | null;
  is_me: boolean;
};
export type TeamInvite = {
  id: string;
  email: string;
  role: BrandRole;
  created_at: string;
  expires_at: string;
};
export type Team = { role: BrandRole; members: TeamMember[]; invites: TeamInvite[] };

export const teamKeys = {
  mine: ["brands", "team"] as const,
  invite: (token: string) => ["invites", token] as const,
  /** Invites waiting for this account's own e-mail. */
  myInvites: (userId: string) => ["invites", "mine", userId] as const,
};

export function useTeam(enabled = true) {
  return useQuery({ queryKey: teamKeys.mine, queryFn: () => api<Team>("/brand/members"), enabled });
}

/** Sends an invite. The server returns the invite: it replaces an older one to the same address. */
export function useInviteMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: TeamInviteInput) =>
      api<TeamInvite>("/brand/invites", { method: "POST", json: input }),
    onSuccess: (invite) =>
      qc.setQueryData<Team>(
        teamKeys.mine,
        (team) =>
          team && { ...team, invites: [invite, ...team.invites.filter((i) => i.email !== invite.email)] },
      ),
  });
}

export function useResendInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<TeamInvite>(`/brand/invites/${id}/resend`, { method: "POST" }),
    onSuccess: (invite) =>
      qc.setQueryData<Team>(
        teamKeys.mine,
        (team) => team && { ...team, invites: team.invites.map((i) => (i.id === invite.id ? invite : i)) },
      ),
  });
}

export function useCancelInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/brand/invites/${id}`, { method: "DELETE" }),
    onSuccess: (_void, id) =>
      qc.setQueryData<Team>(
        teamKeys.mine,
        (team) => team && { ...team, invites: team.invites.filter((i) => i.id !== id) },
      ),
  });
}

export function useUpdateMemberRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, role }: { id: string; role: BrandRole }) =>
      api<{ id: string; role: BrandRole }>(`/brand/members/${id}`, { method: "PATCH", json: { role } }),
    // An owner may change their own role: what they are allowed to do comes from `me` and the brand.
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: teamKeys.mine }),
        qc.invalidateQueries({ queryKey: meKeys.all }),
        qc.invalidateQueries({ queryKey: brandKeys.mine }),
      ]),
  });
}

/**
 * Removes a member. Leaving the team yourself changes what the signed-in account is, so it ends in a
 * full page load, like sign-out (client-state rules).
 */
export function useRemoveMember() {
  const qc = useQueryClient();
  const locale = useLocale();
  return useMutation({
    mutationFn: ({ id }: { id: string; self: boolean }) =>
      api<void>(`/brand/members/${id}`, { method: "DELETE" }),
    onSuccess: (_void, { self }) => {
      if (self) return window.location.replace(`/${locale}/brand`);
      return qc.invalidateQueries({ queryKey: teamKeys.mine });
    },
  });
}

export type InvitePreview = {
  brand_name: string;
  logo_url: string | null;
  /** Masked: "al••••@nur.az". */
  email: string;
  role: BrandRole;
  state: "valid" | "expired" | "revoked" | "accepted";
};

export function useInvitePreview(token: string) {
  return useQuery({
    queryKey: teamKeys.invite(token),
    queryFn: () => api<InvitePreview>(`/invites/${token}`),
    retry: false,
  });
}

/** Joining a brand changes the account's role and brand: a full page load to the dashboard. */
export function useAcceptInvite(token: string) {
  const locale = useLocale();
  return useMutation({
    /** `full_name`: the person's own name, saved on their profile as they join. */
    mutationFn: (full_name: string) =>
      api<{ brand_id: string }>(`/invites/${token}/accept`, { method: "POST", json: { full_name } }),
    onSuccess: () => window.location.replace(`/${locale}/brand`),
  });
}

export type MyInvite = { id: string; brand_name: string; logo_url: string | null; role: BrandRole };

/** Onboarding: invites for the signed-in e-mail, for someone who came without the invite link. */
export function useMyInvites(userId: string | null) {
  return useQuery({
    queryKey: teamKeys.myInvites(userId ?? ""),
    queryFn: () => api<MyInvite[]>("/me/invites"),
    enabled: !!userId,
    retry: false,
  });
}

/** Same ending as useAcceptInvite: the account's role and brand changed. */
export function useAcceptMyInvite() {
  const locale = useLocale();
  return useMutation({
    mutationFn: ({ id, full_name }: { id: string; full_name: string }) =>
      api<{ brand_id: string }>(`/me/invites/${id}/accept`, { method: "POST", json: { full_name } }),
    onSuccess: () => window.location.replace(`/${locale}/brand`),
  });
}
