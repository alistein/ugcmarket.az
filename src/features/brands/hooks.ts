"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { meKeys } from "@/features/me/hooks";
import { api } from "@/lib/api-client";
import type { BrandCreateInput, BrandProfileInput, BrandRole } from "@/schemas";

export type MyBrand = {
  id: string;
  slug: string | null;
  name: string;
  logo_url: string | null;
  category: string;
  website: string | null;
  /** Public text on /brands/<slug>. */
  about: string | null;
  review_status: "pending" | "approved" | "rejected";
  /** Rejected only: what the admin wrote. */
  review_reason: string | null;
  created_at: string;
  /** The signed-in account's role in this brand: only owners edit the profile. */
  role: BrandRole;
  brand_contacts: { instagram: string | null; phone: string | null; email: string | null } | null;
};

export const brandKeys = { mine: ["brands", "mine"] as const };

/** Own brand, or null before setup. */
export function useMyBrand(enabled = true) {
  return useQuery({ queryKey: brandKeys.mine, queryFn: () => api<MyBrand | null>("/brands/me"), enabled });
}

export function useCreateBrand() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: BrandCreateInput) => api<MyBrand>("/brands", { method: "POST", json: input }),
    onSuccess: (brand) => {
      qc.setQueryData(brandKeys.mine, brand);
      // Returned so the mutation waits: screens navigate in onSuccess and must read a fresh `me`.
      return qc.invalidateQueries({ queryKey: meKeys.all });
    },
  });
}

/**
 * Owners delete the brand; everyone in it keeps their account. The brand is gone for every screen, so
 * the page reloads (a full load, like a change of user) and lands on the setup intro.
 */
export function useDeleteBrand() {
  const locale = useLocale();
  return useMutation({
    mutationFn: () => api<void>("/brands/me", { method: "DELETE" }),
    onSuccess: () => window.location.replace(`/${locale}/brand`),
  });
}

export function useUpdateBrand() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: BrandProfileInput) => api<MyBrand>("/brands/me", { method: "PATCH", json: input }),
    onSuccess: (brand) => {
      qc.setQueryData(brandKeys.mine, brand);
      // Returned so the mutation waits: screens navigate in onSuccess and must read a fresh `me`.
      return qc.invalidateQueries({ queryKey: meKeys.all });
    },
  });
}
