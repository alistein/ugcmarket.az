"use client";

import { useParams } from "next/navigation";
import { useMe } from "@/features/me/hooks";
import { PublicCreatorProfile, PublicCreatorStatus } from "@/features/creators/components/public-profile";
import { useMyCreator, usePublicCreator } from "@/features/creators/hooks";

/**
 * Public page. Approved profiles load from /api/creators/[handle] (a brand also gets pending creators
 * who applied to it); the owner of a pending or rejected profile sees their own data as a preview.
 */
export function CreatorProfileView() {
  const { handle } = useParams<{ handle: string }>();
  const { data: me, isPending: mePending } = useMe();
  const pub = usePublicCreator(handle, me?.id ?? null, !mePending);
  const isOwner = me?.role === "creator" && me.creator?.handle?.toLowerCase() === handle.toLowerCase();
  const mine = useMyCreator(isOwner && pub.isError);

  if (pub.data) return <PublicCreatorProfile creator={pub.data} isOwner={isOwner} />;
  if (pub.isError && isOwner && mine.data)
    return <PublicCreatorProfile creator={mine.data} isOwner preview />;
  if (pub.isPending || (isOwner && mine.isPending)) return <PublicCreatorStatus kind="loading" />;
  return <PublicCreatorStatus kind="notFound" />;
}
