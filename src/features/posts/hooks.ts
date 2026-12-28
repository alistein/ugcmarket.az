"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { applicationKeys } from "@/features/applications/hooks";
import type { BrandApplication, MyApplication } from "@/features/applications/hooks";
import { creatorKeys } from "@/features/creators/hooks";
import { api } from "@/lib/api-client";
import type { ApplicationPost, PostLinkInput, PostSeen } from "@/schemas";

export type { ApplicationPost, PostLinkInput, PostSeen } from "@/schemas";

/**
 * The creator sends or replaces the video link of an accepted application (spec "Collaboration video").
 * The server returns the post: it goes straight into Müraciətlərim. The Reel was also added to the
 * portfolio, so the creator's own profile is refetched.
 */
export function useSubmitPost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: PostLinkInput) => api<ApplicationPost>("/posts", { method: "POST", json: input }),
    onSuccess: (post, input) => {
      qc.setQueryData<MyApplication[]>(applicationKeys.mine, (list) =>
        list?.map((a) => (a.id === input.application_id ? { ...a, post } : a)),
      );
      return qc.invalidateQueries({ queryKey: creatorKeys.mine });
    },
  });
}

/** The brand's team opened the video: marked once, straight into the inbox list. */
export function useMarkPostSeen() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (postId: string) => api<PostSeen>(`/posts/${postId}/seen`, { method: "POST" }),
    onSuccess: ({ id, seen_by_brand_at }) => {
      if (!seen_by_brand_at) return;
      qc.setQueryData<BrandApplication[]>(applicationKeys.brand, (list) =>
        list?.map((a) =>
          a.posts?.some((p) => p.id === id)
            ? { ...a, posts: a.posts.map((p) => (p.id === id ? { ...p, seen_by_brand_at } : p)) }
            : a,
        ),
      );
    },
  });
}

/**
 * The videos on screen that nobody on the team has opened are marked seen, each post id once (the ref
 * survives strict mode's second effect run and every re-render; the answer updates the inbox list).
 */
export function useSeePosts(posts: Pick<ApplicationPost, "id" | "seen_by_brand_at">[]) {
  const { mutate } = useMarkPostSeen();
  const sent = useRef(new Set<string>());
  const unseen = posts
    .filter((p) => !p.seen_by_brand_at)
    .map((p) => p.id)
    .join(",");
  useEffect(() => {
    for (const id of unseen ? unseen.split(",") : []) {
      if (sent.current.has(id)) continue;
      sent.current.add(id);
      mutate(id);
    }
  }, [unseen, mutate]);
}

/** Unused since the collaboration video (D4): the brand no longer confirms. Kept for the old endpoint. */
export function useConfirmPost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (postId: string) => api<unknown>(`/posts/${postId}/confirm`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: applicationKeys.all }),
  });
}
