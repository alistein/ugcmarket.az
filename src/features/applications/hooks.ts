"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { campaignKeys } from "@/features/campaigns/hooks";
import { chatKeys } from "@/features/chat/keys";
import type { Network, SocialStats } from "@/features/creators/hooks";
import { api } from "@/lib/api-client";
import type {
  ApplicationSelection,
  ApplicationPost,
  ApplicationResult,
  ApplicationProgress,
  ApplicationReviewInput,
  BrandApplicationStatus,
  BrandPeriod,
  CreatorNotificationPrefs,
  Deliverable,
  CreatorNotificationPrefsInput,
  HiddenReason,
  ResultReason,
} from "@/schemas";
import { useMe } from "@/features/me/hooks";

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
  campaign: {
    id: string;
    title: string | null;
    status: string;
    deadline: string | null;
    compensation_type: string;
    currency: string;
    /** Instagram is set only when the brand accepted the creator (never phone or e-mail). */
    brand: { name: string; logo_url: string | null; instagram: string | null } | null;
    /** The listing's terms: set only when accepted, null otherwise. */
    compensation_value: number | null;
    gift_type: string | null;
    compensation_details: string | null;
    deliverables: Deliverable[] | null;
    requirements: string | null;
  } | null;
  /** The video link the creator sent (accepted only; spec "Collaboration video"). */
  post: ApplicationPost | null;
  /** The brand's decision, once it made one (spec "Application results for creators", D9). */
  result: ApplicationResult | null;
  result_reason: ResultReason | null;
  /** The brand's note to the creator on a decline. */
  result_note: string | null;
  result_at: string | null;
  /** Declined only: how the listing's selection went; each number null when not shown. */
  selection: ApplicationSelection | null;
  /** How far the brand has got with it (spec "Application status for creators"). */
  progress: ApplicationProgress;
};

export function useMyApplications(enabled = true) {
  return useQuery({
    queryKey: applicationKeys.mine,
    queryFn: () => api<MyApplication[]>("/applications/mine"),
    enabled,
  });
}

/** The creator's own e-mail switch (application results). The viewer is part of the key. */
export const creatorNotificationKeys = {
  prefs: (userId: string | undefined) => ["applications", "notifications", userId] as const,
};

export function useCreatorNotificationPrefs(enabled = true) {
  const { data: me } = useMe(enabled);
  return useQuery({
    queryKey: creatorNotificationKeys.prefs(me?.id),
    queryFn: () => api<CreatorNotificationPrefs>("/me/notifications"),
    enabled: enabled && !!me,
  });
}

/** Flips the switch at once; a failed save puts it back. */
export function useUpdateCreatorNotificationPrefs() {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const key = creatorNotificationKeys.prefs(me?.id);
  return useMutation({
    mutationFn: (input: CreatorNotificationPrefsInput) =>
      api<CreatorNotificationPrefs>("/me/notifications", { method: "PATCH", json: input }),
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<CreatorNotificationPrefs>(key);
      if (previous) qc.setQueryData<CreatorNotificationPrefs>(key, { ...previous, ...input });
      return { previous };
    },
    onError: (_e, _input, context) => {
      if (context?.previous) qc.setQueryData(key, context.previous);
    },
    onSuccess: (prefs) => qc.setQueryData(key, prefs),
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
  contact: { instagram: string | null } | null;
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
  campaign: {
    id: string;
    title: string | null;
    /** The listing's direction: the creator's matching directions are shown first in the inbox. */
    category?: string | null;
    compensation_type: string;
    published_at: string | null;
    /** Closed or past its deadline: nobody can be answered any more. */
    over?: boolean;
  };
  /**
   * The listing is over and this creator was not accepted: why. The row then says nothing else, the server
   * leaves the creator, the message, the price and the contacts out.
   */
  hidden?: HiddenReason | null;
  /** The team's private status (the creator never sees it). */
  brand_status: BrandApplicationStatus;
  /** What the creator was told; null: nothing yet. Missing before the results migration. */
  result?: ApplicationResult | null;
  brand_note: string | null;
  /** null until someone on the brand's side opened it. */
  brand_seen_at: string | null;
  /** The video the accepted creator sent (at most one: spec "Collaboration video", D1). */
  posts: ApplicationPost[];
};

/** The brand's inbox. `poll`: the dashboard keeps it fresh every 5 minutes (sidebar badge, home). */
export function useBrandApplications(enabled = true) {
  return useQuery({
    queryKey: applicationKeys.brand,
    queryFn: () => api<BrandApplication[]>("/brand/applications"),
    enabled,
    refetchInterval: 300_000,
  });
}

/** Accepting and declining tell the creator, so only an approved brand can (the server refuses the rest). */
export function useCanDecide() {
  const { data: me } = useMe();
  return !me?.brand || me.brand.review_status === "approved";
}

type ReviewResult = Pick<BrandApplication, "id" | "brand_status" | "brand_note" | "brand_seen_at" | "result">;

/** Status or note of one application. The server returns the review: it goes straight into the list. */
export function useUpdateApplicationReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string } & ApplicationReviewInput) =>
      api<ReviewResult>(`/applications/${id}`, { method: "PATCH", json: input }),
    onSuccess: (
      { brand_status: status, brand_note: note, result, ...review },
      { brand_status, brand_note },
    ) => {
      // Only what this call changed: a note and a status can be saved at the same moment, and the answer
      // that comes last must not put the other one back.
      const changed = {
        ...review,
        ...(brand_status !== undefined && { brand_status: status, ...(result !== undefined && { result }) }),
        ...(brand_note !== undefined && { brand_note: note }),
      };
      qc.setQueryData<BrandApplication[]>(applicationKeys.brand, (list) =>
        list?.map((a) => (a.id === review.id ? { ...a, ...changed } : a)),
      );
      // The home numbers and the listings' "new" counts read the same marks.
      void qc.invalidateQueries({ queryKey: brandOverviewKey });
      void qc.invalidateQueries({ queryKey: campaignKeys.mine });
      // The chat says the decision too, and opens or closes with it.
      if (brand_status) void qc.invalidateQueries({ queryKey: chatKeys.all });
      // Declined after the listing was over: the server hides the creator from now on.
      if (status === "declined") {
        const row = qc
          .getQueryData<BrandApplication[]>(applicationKeys.brand)
          ?.find((a) => a.id === review.id);
        if (row?.campaign.over) void qc.invalidateQueries({ queryKey: applicationKeys.brand });
      }
    },
    // The status may be saved and the creator not told: the list shows how it stands, to choose again.
    onError: (_e, { brand_status }) => {
      if (brand_status) void qc.invalidateQueries({ queryKey: applicationKeys.brand });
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
    refetchInterval: 300_000,
  });
}
