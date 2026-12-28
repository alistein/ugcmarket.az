"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { creatorKeys } from "@/features/creators/hooks";
import type { Me } from "@/features/me/hooks";
import { api, ApiClientError } from "@/lib/api-client";
import { daysSince, formatCount, portfolioPath } from "@/lib/portfolio";
import { shareOrCopy } from "@/lib/share";
import type {
  CreatorViewSource,
  FolderInput,
  FolderUpdate,
  Portfolio,
  PortfolioBrandInput,
  PortfolioBrandUpdate,
  PortfolioFolder,
  PortfolioFolderPage,
  PortfolioItemUpdate,
} from "@/schemas";
import { portfolioKeys } from "./keys";

/** The signed-in creator on their own page, also while they look at it as a brand. */
export const ownsPage = (me: Me | undefined, handle: string) =>
  me?.role === "creator" && me.creator?.handle?.toLowerCase() === handle.toLowerCase();

// ── Reads ────────────────────────────────────────────────────────────────

/** Waits for `me` (`enabled`): the answer depends on who is looking. */
export function usePortfolio(
  handle: string,
  viewerId: string | null,
  enabled: boolean,
  /** Analytics: "sheet" when the brand's applicant window reads it. Same data, same key. */
  from: CreatorViewSource = "profile",
) {
  return useQuery({
    queryKey: portfolioKeys.public(handle, viewerId),
    queryFn: () =>
      api<Portfolio>(
        `/creators/${encodeURIComponent(handle)}/portfolio${from === "sheet" ? "?from=sheet" : ""}`,
      ),
    enabled,
  });
}

export function usePortfolioFolder(
  handle: string,
  folder: string,
  viewerId: string | null,
  enabled: boolean,
) {
  return useQuery({
    queryKey: portfolioKeys.folder(handle, folder, viewerId),
    queryFn: () =>
      api<PortfolioFolderPage>(
        `/creators/${encodeURIComponent(handle)}/portfolio/${encodeURIComponent(folder)}`,
      ),
    enabled,
  });
}

/** The owner's own: also empty folders, brands without a video, and before approval. */
export function useMyPortfolio(enabled: boolean) {
  return useQuery({
    queryKey: portfolioKeys.mine,
    queryFn: () => api<Portfolio>("/creators/me/portfolio"),
    enabled,
  });
}

// ── The owner's changes ──────────────────────────────────────────────────

/** The server answers every change with the whole portfolio, so every count on the page is right at once. */
function useStorePortfolio() {
  const qc = useQueryClient();
  return (p: Portfolio) => {
    qc.setQueryData(portfolioKeys.mine, p);
    qc.removeQueries({ queryKey: portfolioKeys.publics, type: "inactive" });
  };
}

const post = <T>(path: string, json: unknown) => api<T>(path, { method: "POST", json });
const patch = (path: string, json: unknown) => api<Portfolio>(path, { method: "PATCH", json });
const del = (path: string) => api<Portfolio>(path, { method: "DELETE" });
const ME = "/creators/me/portfolio";

export function useCreateFolder() {
  const store = useStorePortfolio();
  return useMutation({
    mutationFn: (input: FolderInput) =>
      post<{ folder_id: string; portfolio: Portfolio }>(`${ME}/folders`, input),
    onSuccess: (r) => store(r.portfolio),
  });
}

export function useUpdateFolder() {
  const store = useStorePortfolio();
  return useMutation({
    mutationFn: ({ id, ...input }: FolderUpdate & { id: string }) => patch(`${ME}/folders/${id}`, input),
    onSuccess: store,
  });
}

export function useDeleteFolder() {
  const store = useStorePortfolio();
  return useMutation({ mutationFn: (id: string) => del(`${ME}/folders/${id}`), onSuccess: store });
}

export function useAddPortfolioBrand() {
  const store = useStorePortfolio();
  return useMutation({
    mutationFn: (input: PortfolioBrandInput) =>
      post<{ brand_id: string; portfolio: Portfolio }>(`${ME}/brands`, input),
    onSuccess: (r) => store(r.portfolio),
  });
}

export function useUpdatePortfolioBrand() {
  const store = useStorePortfolio();
  return useMutation({
    mutationFn: ({ id, ...input }: PortfolioBrandUpdate & { id: string }) =>
      patch(`${ME}/brands/${id}`, input),
    onSuccess: store,
  });
}

export function useRemovePortfolioBrand() {
  const store = useStorePortfolio();
  return useMutation({ mutationFn: (id: string) => del(`${ME}/brands/${id}`), onSuccess: store });
}

export function useUpdatePortfolioItem() {
  const store = useStorePortfolio();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: PortfolioItemUpdate & { id: string }) => patch(`${ME}/${id}`, input),
    onSuccess: (p) => {
      store(p);
      // The edit page shows the same video's name.
      return qc.invalidateQueries({ queryKey: creatorKeys.mine });
    },
  });
}

/** An API error as text: `message` is an i18n key. */
export function useErrorText() {
  const t = useTranslations();
  return useCallback(
    (e: unknown) => {
      const key = e instanceof ApiClientError ? e.message : "errors.unknown";
      return t.has(key as never) ? t(key as never) : t("errors.unknown");
    },
    [t],
  );
}

// ── View helpers ─────────────────────────────────────────────────────────

/** "1,8M" in the page's language. */
export function useCount() {
  const locale = useLocale();
  return useCallback((n: number | null) => (n == null ? "–" : formatCount(n, locale)), [locale]);
}

const never = () => () => {};

/**
 * "Instagram-dan, bu gün". null on the server and in the first browser render: "today" depends on the
 * visitor's clock, not on the server's.
 */
export function useFreshness(refreshedAt: string | null): string | null {
  const t = useTranslations("portfolio.stats");
  const days = useSyncExternalStore(
    never,
    () => (refreshedAt ? daysSince(refreshedAt) : null),
    () => null,
  );
  return days == null ? null : t("fresh", { days });
}

/**
 * View state in the URL without asking the server for the page again: Next follows native history calls,
 * so a video opens the moment it is tapped. `push` adds a step the back button returns from.
 */
export function useShallowParams() {
  const params = useSearchParams();
  const set = useCallback((patch: Record<string, string | null>, push = false) => {
    const url = new URL(window.location.href);
    for (const [key, value] of Object.entries(patch)) {
      if (value === null) url.searchParams.delete(key);
      else url.searchParams.set(key, value);
    }
    window.history[push ? "pushState" : "replaceState"](null, "", url);
  }, []);
  return [params, set] as const;
}

/**
 * The open video (`?video=`), so a brand can send a link to one video. Opening adds a history step: on a
 * phone, back closes the sheet instead of leaving the page.
 */
export function useVideoParam() {
  const [params, set] = useShallowParams();
  // Opened from this page, not by a link that already had ?video= or by a reload.
  const pushed = useRef(false);
  return {
    videoId: params.get("video"),
    open: (id: string) => {
      pushed.current = true;
      set({ video: id }, true);
    },
    close: () => {
      if (pushed.current) {
        pushed.current = false;
        window.history.back();
      } else set({ video: null });
    },
  };
}

/** A folder's name. "Hamısı" and "Əməkdaşlıqlar" are ours, so they follow the language of the page. */
export function useFolderName() {
  const t = useTranslations("portfolio.folders");
  return (f: Pick<PortfolioFolder, "kind" | "name">) =>
    f.kind === "all" || f.kind === "collabs" ? t(f.kind) : f.name;
}

/**
 * The page's public link, without a language: the visitor's own language is picked when they open it.
 * `share` opens the phone's share sheet (copies on computers), `copy` always copies.
 */
export function useShareLink({ handle, folder, title }: { handle: string; folder?: string; title: string }) {
  const t = useTranslations("portfolio");
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const url = () => `${window.location.origin}${portfolioPath(handle, folder)}`;
  const done = (ok: boolean) => {
    if (!ok) return void toast.error(t("copyFailed"));
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1800);
  };
  return {
    copied,
    copy: () =>
      navigator.clipboard.writeText(url()).then(
        () => done(true),
        () => done(false),
      ),
    share: async () => {
      const result = await shareOrCopy({ title, url: url() });
      if (result === "copied" || result === "failed") done(result === "copied");
    },
  };
}
