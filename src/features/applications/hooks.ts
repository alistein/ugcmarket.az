"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { campaignKeys } from "@/features/campaigns/hooks";
import type { Network, SocialStats } from "@/features/creators/hooks";
import { api } from "@/lib/api-client";
import type { ApplicationReviewInput, BrandApplicationStatus, BrandPeriod } from "@/schemas";

export const applicationKeys = {
  all: ["applications"] as const,
  mine: ["applications", "mine"] as const,
  campaign: (campaignId: string) => ["applications", "campaign", campaignId] as const,
  /** The brand's inbox: every application to its listings. */
  brand: ["applications", "brand"] as const,
};

export type ApplyResult = {
  application_id: string;
  already_applied: boolean;
  /** Brand Instagram only: phone and email are never sent to creators. */
  contact: { instagram: string | null } | null;
};

export function useApply(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { message?: string; bid_amount?: number }) =>
      api<ApplyResult>(`/campaigns/${campaignId}/apply`, { method: "POST", json: input }),
    // Besides the creator's own list, the board and the listing page carry the "Applied" mark.
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: applicationKeys.all }),
        qc.invalidateQueries({ queryKey: campaignKeys.boards }),
        qc.invalidateQueries({ queryKey: campaignKeys.details }),
      ]),
  });
}

/** The creator's own applications (newest first). */
export type MyApplication = {
  id: string;
  /** The creator's price on a bid listing. */
  bid_amount: number | null;
  created_at: string;
  campaign: { id: string; title: string | null; status: string; deadline: string | null } | null;
};

export function useMyApplications(enabled = true) {
  return useQuery({
    queryKey: applicationKeys.mine,
    queryFn: () => api<MyApplication[]>("/applications/mine"),
    enabled,
  });
}

/** One creator who applied to a brand's listing, with their private contacts (revealed to the brand). */
export type Applicant = {
  id: string;
  message: string | null;
  /** The creator's price on a bid listing (sealed: only this brand sees it). */
  bid_amount: number | null;
  created_at: string;
  creator: {
    id: string;
    handle: string;
    display_name: string;
    avatar_url: string | null;
    gender: "female" | "male" | null;
    birth_year: number | null;
    skills: string[];
    shoot_options: string[];
    city: string;
    categories: string[];
    creator_socials: {
      network: Network;
      handle: string;
      followers: number | null;
      avg_views: number | null;
    }[];
    creator_social_stats: SocialStats[] | null;
  } | null;
  contact: { instagram: string | null; phone: string | null } | null;
};

export function useApplicants(campaignId: string) {
  return useQuery({
    queryKey: applicationKeys.campaign(campaignId),
    queryFn: () => api<Applicant[]>(`/campaigns/${campaignId}/applications`),
  });
}

/** One row of the brand's inbox: the application, its listing, the creator and the team's review. */
export type BrandApplication = Omit<Applicant, "creator"> & {
  creator: Applicant["creator"];
  campaign: { id: string; title: string | null; compensation_type: string };
  /** The team's private status (the creator never sees it). */
  brand_status: BrandApplicationStatus;
  brand_note: string | null;
  /** null until someone on the brand's side opened it. */
  brand_seen_at: string | null;
  /** Links to the published video the creator sent; confirmed by the brand or not yet. */
  posts?: { id: string; url: string; created_at: string; confirmed_by_brand_at: string | null }[];
};

/** The brand's inbox. `poll`: the dashboard keeps it fresh every minute (sidebar badge, home). */
export function useBrandApplications(enabled = true) {
  return useQuery({
    queryKey: applicationKeys.brand,
    queryFn: () => api<BrandApplication[]>("/brand/applications"),
    enabled,
    refetchInterval: 60_000,
  });
}

type ReviewResult = Pick<BrandApplication, "id" | "brand_status" | "brand_note" | "brand_seen_at">;

/** Status or note of one application. The server returns the review: it goes straight into the list. */
export function useUpdateApplicationReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string } & ApplicationReviewInput) =>
      api<ReviewResult>(`/applications/${id}`, { method: "PATCH", json: input }),
    onSuccess: (review) => {
      qc.setQueryData<BrandApplication[]>(applicationKeys.brand, (list) =>
        list?.map((a) => (a.id === review.id ? { ...a, ...review } : a)),
      );
      // The home numbers and the listings' "new" counts read the same marks.
      void qc.invalidateQueries({ queryKey: brandOverviewKey });
      void qc.invalidateQueries({ queryKey: campaignKeys.mine });
    },
  });
}

/** Opening an application marks it as seen for the brand. */
export function useMarkApplicationsSeen() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) =>
      api<{ ids: string[]; seen_at?: string }>("/brand/applications/seen", { method: "POST", json: { ids } }),
    onSuccess: ({ ids, seen_at }) => {
      if (!seen_at) return;
      const seen = new Set(ids);
      qc.setQueryData<BrandApplication[]>(applicationKeys.brand, (list) =>
        list?.map((a) => (seen.has(a.id) && !a.brand_seen_at ? { ...a, brand_seen_at: seen_at } : a)),
      );
      void qc.invalidateQueries({ queryKey: brandOverviewKey });
      void qc.invalidateQueries({ queryKey: campaignKeys.mine });
    },
  });
}

/** GET /api/brand/overview (the dashboard home). */
export type BrandOverview = {
  stats: {
    // Totals for the chosen period (open listings: right now); `series` is the dots, oldest first.
    open_listings: { total: number; series: number[] };
    applications: { total: number; series: number[] };
    new_applications: { total: number; series: number[] };
    views: { total: number; series: number[] };
  };
  attention: {
    ending_soon: number;
    rejected: number;
    in_review: number;
    no_applications: number;
    drafts: number;
    brand: "pending" | "rejected" | null;
    first_listing: boolean;
  };
  open_listings: {
    id: string;
    title: string | null;
    applications: number;
    creators_needed: number;
    deadline: string | null;
    published_at: string | null;
  }[];
};

export const brandOverviewKey = ["brands", "overview"] as const;

export function useBrandOverview(period: BrandPeriod, enabled = true) {
  return useQuery({
    queryKey: [...brandOverviewKey, period],
    queryFn: () => api<BrandOverview>(`/brand/overview?period=${period}`),
    enabled,
    // Switching the period keeps the old numbers until the new ones arrive: no skeleton flash.
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
}
