"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import type { z } from "zod";
import { usePathname, useRouter } from "@/i18n/navigation";

type Patch<T> = { [K in keyof T]?: T[K] | undefined };

/**
 * View state that lives in the URL (AGENTS.md "Client state"): filters, search text, sort, page, the open
 * tab and the open row. The query string is parsed through `schema` on every render, never copied into
 * state, so a page that Next kept mounted always shows what its URL says.
 *
 *   const schema = z.object({ q: z.string().optional().catch(undefined), page: z.coerce.number().optional().catch(undefined) });
 *   const [search, set] = useUrlState(schema);
 *   set({ q: "nar", page: undefined });          // replaces the entry, no scroll jump
 *   set({ open: row.id }, { history: "push" });  // phones: back closes the sheet (useSheetHistory)
 *
 * Give every field `.optional().catch(undefined)`, so a hand-edited URL never throws. `undefined`, `""`
 * and `null` remove a key. The caller must sit inside `<Suspense>` (it reads `useSearchParams`).
 */
export function useUrlState<S extends z.ZodType<Record<string, unknown>>>(schema: S) {
  type T = z.infer<S>;
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const search = useMemo<T>(() => {
    const parsed = schema.safeParse(Object.fromEntries(params));
    return (parsed.success ? parsed.data : {}) as T;
  }, [params, schema]);

  const set = useCallback(
    (patch: Patch<T>, opts: { history?: "replace" | "push" } = {}) => {
      // Start from the address bar, not from this render: two calls in one tick must not lose a key.
      const next = new URLSearchParams(window.location.search);
      for (const [key, value] of Object.entries(patch)) {
        if (value === undefined || value === null || value === "") next.delete(key);
        else next.set(key, String(value));
      }
      const qs = next.toString();
      const href = qs ? `${pathname}?${qs}` : pathname;
      if (opts.history === "push") router.push(href, { scroll: false });
      else router.replace(href, { scroll: false });
    },
    [pathname, router],
  );

  return [search, set] as const;
}
