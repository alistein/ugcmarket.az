"use client";

import type { GiftType } from "@/schemas";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import posthog from "posthog-js";
import type { z } from "zod";
import { ApiClientError, api } from "@/lib/api-client";
import type { CampaignDraft, CampaignFilters, CampaignStatusChange, Deliverable } from "@/schemas";
import { campaignKeys } from "./keys";

export { campaignKeys, viewerKey } from "./keys";

function toQuery(f: Partial<CampaignFilters>) {
  const p = new URLSearchParams();
  Object.entries(f).forEach(([k, v]) => v !== undefined && String(v) !== "" && p.set(k, String(v)));
  const s = p.toString();
  return s ? `?${s}` : "";
}

/**
 * The browser's anonymous PostHog id, so the server can count signed-out board and listing
 * views (H3 funnel). Empty when PostHog isn't set up.
 */
function viewHeaders(): Record<string, string> {
  try {
    const id = posthog.__loaded ? posthog.get_distinct_id() : null;
    return id ? { "x-posthog-id": id } : {};
  } catch {
    return {};
  }
}

export type BoardPage = { items: CampaignCard[]; total: number; page: number; page_size: number };

/** The public board, 20 at a time ("Show more"). Keyed by signed-in state: pay depends on it. */
export function useCampaignBoard(filters: Partial<CampaignFilters>, viewerKey: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: campaignKeys.board(filters, viewerKey),
    enabled,
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api<BoardPage>(`/campaigns${toQuery({ ...filters, page: pageParam })}`, { headers: viewHeaders() }),
    getNextPageParam: (last) => (last.page * last.page_size < last.total ? last.page + 1 : undefined),
  });
}

/** The newest open listings for the landing carousel. Not counted as a board view (no PostHog id). */
export function useLandingListings(viewerKey: string, enabled = true) {
  return useQuery({
    queryKey: campaignKeys.landing(viewerKey),
    enabled,
    queryFn: () => api<BoardPage>(`/campaigns${toQuery({ page_size: 7, source: "landing" })}`),
    select: (d) => d.items,
  });
}

/** Pay is hidden from signed-out visitors and other brands, so the cache is split by viewer. */
export function useCampaign(id: string, viewerKey = "out", enabled = true) {
  return useQuery({
    queryKey: campaignKeys.detail(id, viewerKey),
    enabled,
    queryFn: () => api<CampaignDetail>(`/campaigns/${id}`, { headers: viewHeaders() }),
    // A 404 means "not published" (or gone): don't retry, the owner preview takes over.
    retry: (n, e) => !(e instanceof ApiClientError && e.status === 404) && n < 2,
  });
}

export type CampaignStatusValue = "draft" | "pending_review" | "published" | "paused" | "closed" | "rejected";

/** A brand's own listing, any status, with its application count. */
export type MyCampaign = {
  id: string;
  slug: string | null;
  /** null only on drafts (they can be saved half-filled). */
  title: string | null;
  /** Start of the description (cut on the server). */
  description: string | null;
  status: CampaignStatusValue;
  /** Content direction (taxonomy key); null on a half-filled draft. */
  category: string | null;
  /** Rejected only: what the admin wrote when sending it back. */
  review_reason: string | null;
  /** Public page views since the listing went up (the owner's own views are not counted). */
  views: number;
  /** Applications nobody on the brand's side has opened yet. */
  new_applications: number;
  /** What the listing asks for: [{ format: "reels", count: 3 }, …]. */
  deliverables: Deliverable[];
  compensation_type: string;
  compensation_value: number | null;
  currency: string;
  deadline: string | null;
  created_at: string;
  published_at: string | null;
  /** Set when the brand archived it (hidden from the main list, status unchanged). */
  archived_at: string | null;
  compensation_details: string | null;
  gift_type?: GiftType | null;
  city: string | null;
  /** How many creators the brand will pick (anyone may apply; this is not a cap). */
  creators_needed?: number;
  applications: { count: number }[];
  /** Newest three applicants (for the avatar stack). */
  recent_applicants: { creator: { display_name: string; avatar_url: string | null } | null }[];
};

/** `poll`: the dashboard home follows its listings live (every 5 minutes). */
export function useMyCampaigns(enabled = true, poll = false) {
  return useQuery({
    queryKey: campaignKeys.mine,
    queryFn: () => api<MyCampaign[]>("/campaigns/mine"),
    enabled,
    refetchInterval: poll ? 300_000 : false,
  });
}

export function useDuplicateCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<{ id: string }>(`/campaigns/${id}/duplicate`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: campaignKeys.mine }),
  });
}

export function useCreateCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CampaignDraft) =>
      api<{ id: string; status: string }>("/campaigns", { method: "POST", json: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: campaignKeys.mine }),
  });
}

/** Status change for any own listing (the id comes with the call, e.g. right after create). */
export function useSetCampaignStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string } & z.infer<typeof CampaignStatusChange>) =>
      api<{ id: string; status: string }>(`/campaigns/${id}/status`, { method: "POST", json: { status } }),
    // A status change shows everywhere: own list, owner view, the public board and listing page.
    onSuccess: () => qc.invalidateQueries({ queryKey: campaignKeys.all }),
  });
}

/** Archive a finished listing, or restore it (the status stays as it was). */
export function useArchiveCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) =>
      api<{ id: string; archived_at: string | null }>(`/campaigns/${id}/archive`, {
        method: "POST",
        json: { archived },
      }),
    // Only finished listings can be archived, so the public board and listing page don't change.
    onSuccess: (_data, { id }) =>
      Promise.all([
        qc.invalidateQueries({ queryKey: campaignKeys.mine }),
        qc.invalidateQueries({ queryKey: campaignKeys.own(id) }),
      ]),
  });
}

/** Every column of an own listing (owner view, any status). */
export type OwnCampaign = Omit<
  MyCampaign,
  "applications" | "recent_applicants" | "review_reason" | "views" | "new_applications"
> & {
  brand_id: string;
  description: string | null;
  category: string | null;
  collaboration_model: "post" | "ugc";
  network: string;
  compensation_details: string | null;
  gift_type?: GiftType | null;
  creators_needed: number;
  min_followers: number;
  city: string | null;
  requirements: string | null;
  usage_rights: string | null;
};

export function useOwnCampaign(id: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: campaignKeys.own(id),
    queryFn: () => api<OwnCampaign>(`/campaigns/${id}?own=1`),
  });
}

export function useUpdateCampaign(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CampaignDraft) =>
      api<OwnCampaign>(`/campaigns/${id}`, { method: "PATCH", json: input }),
    onSuccess: (fresh) => {
      qc.setQueryData(campaignKeys.own(id), fresh);
      // An edit to a live listing also shows on the public board and listing page.
      // Returned so the mutation waits: screens navigate in onSuccess and must read fresh data.
      return Promise.all([
        qc.invalidateQueries({ queryKey: campaignKeys.mine }),
        qc.invalidateQueries({ queryKey: campaignKeys.boards }),
        qc.invalidateQueries({ queryKey: campaignKeys.details }),
      ]);
    },
  });
}

export function useChangeCampaignStatus(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: z.infer<typeof CampaignStatusChange>) =>
      api<unknown>(`/campaigns/${id}/status`, { method: "POST", json: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: campaignKeys.all }),
  });
}

export type CampaignCard = {
  id: string;
  /** Readable URL part, set when first published (null on drafts). */
  slug: string | null;
  title: string;
  /** Board: the start of the description (two lines on the card). */
  description: string | null;
  category: string;
  network: string;
  /** "post": published on the creator's account ("ugc" was removed, 2026-11-25). */
  collaboration_model: string;
  deliverables: Deliverable[];
  compensation_type: string;
  compensation_value: number | null;
  compensation_details: string | null;
  gift_type?: GiftType | null;
  currency: string;
  city: string | null;
  deadline: string;
  min_followers: number;
  creators_needed: number;
  published_at: string | null;
  brand: {
    id: string;
    slug?: string | null;
    name: string;
    logo_url: string | null;
    category: string | null;
  } | null;
  /** Why pay was left out by the server: signed out, or another brand's listing. null = shown. */
  pay_hidden: PayHidden;
  /** Barter: the offer's money value found in the brand's text ("100 AZN"), else null. */
  barter_value?: number | null;
  /** Creators: already applied. */
  applied?: boolean;
  /** Brands: their own listing. */
  mine?: boolean;
};

export type PayHidden = "signed_out" | "brand" | null;

/** Public listing page data (published only; the owner sees any status via useOwnCampaign). */
export type CampaignDetail = Omit<CampaignCard, "brand" | "applied" | "mine" | "pay_hidden"> & {
  pay_hidden?: PayHidden;
  brand_id: string;
  status: CampaignStatusValue;
  description: string;
  requirements: string | null;
  min_followers: number;
  creators_needed: number;
  brand: { id: string; slug?: string | null; name: string; logo_url: string | null; category: string } | null;
  /** Deadline passed: still opens from a link, but takes no applications. */
  ended?: boolean;
  /** Creators under the listing's minimum followers: one level under they may still apply, with a note. */
  below_min_followers?: boolean;
  /** More than one level under the minimum: they cannot apply. */
  below_apply_level?: boolean;
  /** Creators: their followers on the listing's network (null = no account), when there is a minimum. */
  my_followers?: number | null;
};

export type BrandPage = {
  brand: {
    id: string;
    slug: string;
    name: string;
    logo_url: string | null;
    category: string;
    about: string | null;
  };
  listings: CampaignCard[];
};

/** A brand's public page and its open listings (pay depends on the viewer, so it's in the key). */
export function useBrandPage(slug: string, viewerKey: string, enabled = true) {
  return useQuery({
    queryKey: campaignKeys.brandPage(slug, viewerKey),
    enabled,
    queryFn: () => api<BrandPage>(`/brands/${slug}`),
    retry: (n, e) => !(e instanceof ApiClientError && e.status === 404) && n < 2,
  });
}
