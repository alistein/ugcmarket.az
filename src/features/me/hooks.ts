"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { api } from "@/lib/api-client";
import { homeFor } from "@/lib/auth-routes";
import type { BrandRole } from "@/schemas";
import { meKeys } from "./keys";

export type Me = {
  id: string;
  email: string | null;
  role: "brand" | "creator" | "admin" | null;
  status: string;
  /** The person's own name (not the brand's); null until they add it. */
  full_name: string | null;
  creator: { id: string; handle: string; review_status: string } | null;
  /** The brand the account works in, with its role there (owner or member). */
  brand: { id: string; slug: string | null; name: string; review_status: string; role: BrandRole } | null;
} | null;

export { meKeys };

export function useMe(enabled = true) {
  return useQuery({ queryKey: meKeys.all, queryFn: () => api<Me>("/me"), enabled });
}

export function useSetRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (role: "brand" | "creator") => api<void>("/me/role", { method: "POST", json: { role } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: meKeys.all }),
  });
}

/**
 * Switches an account that is still empty between brand and creator (setup screens). What the account is
 * changes, so it ends in a full page load, like joining a brand.
 */
export function useChangeRole() {
  const locale = useLocale();
  return useMutation({
    mutationFn: (role: "brand" | "creator") => api<void>("/me/role", { method: "PATCH", json: { role } }),
    onSuccess: (_void, role) => window.location.replace(`/${locale}${homeFor(role)}`),
  });
}

/** The person's own name (Parametrlər, invite page). Updates `me` in place: the sidebar shows it. */
export function useUpdateMyName() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (full_name: string) => api<void>("/me", { method: "PATCH", json: { full_name } }),
    onSuccess: (_, full_name) => qc.setQueryData<Me>(meKeys.all, (me) => (me ? { ...me, full_name } : me)),
  });
}
