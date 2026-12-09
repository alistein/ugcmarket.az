"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { api, ApiClientError } from "@/lib/api-client";
import type { ApiErrorBody } from "@/lib/api-types";
import type { MediaKitInput, PriceBenchmark } from "@/schemas";
import { toolKeys } from "./keys";

export { toolKeys };

/** Price calculator: aggregates of what creators ask. Changes at most hourly. */
export function usePriceBenchmarks() {
  return useQuery({
    queryKey: toolKeys.prices,
    queryFn: () => api<PriceBenchmark[]>("/tools/prices"),
    staleTime: 60 * 60_000,
  });
}

/** Media kit maker: the form in, a PNG blob out (not JSON, so not through `api()`). */
export function useMediaKitImage() {
  return useMutation({
    mutationFn: async (input: MediaKitInput) => {
      const res = await fetch("/api/tools/media-kit", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const err = ((await res.json().catch(() => null)) as ApiErrorBody | null)?.error;
        throw new ApiClientError(res.status, err?.code ?? "unknown", err?.message ?? "errors.unknown");
      }
      return res.blob();
    },
  });
}
