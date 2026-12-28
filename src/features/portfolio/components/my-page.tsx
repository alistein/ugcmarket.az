"use client";

import { useEffect } from "react";
import { useMe } from "@/features/me/hooks";
import { useRouter } from "@/i18n/navigation";
import { myPagePath } from "@/lib/portfolio";
import { PortfolioSkeleton } from "./status";

/**
 * /me → /@handle of whoever is signed in. Links use the handle directly where it is known; this is for the
 * places that don't know it yet (after sign-in, old bookmarks). No profile yet: the setup form.
 */
export function MyPage() {
  const { data: me, isFetching } = useMe();
  const router = useRouter();
  const handle = me?.creator?.handle;
  // "No profile" from the cache may be a moment old (the profile was just created): wait for the answer.
  const to = handle ? myPagePath(handle) : me && !isFetching ? "/me/profile" : null;
  useEffect(() => {
    if (to) router.replace(to + window.location.search + window.location.hash);
  }, [to, router]);
  return <PortfolioSkeleton />;
}
