import "server-only";
import { dehydrate, HydrationBoundary, QueryClient, type QueryKey } from "@tanstack/react-query";
import { cookies } from "next/headers";
import { meKeys } from "@/features/me/keys";

/**
 * Server-rendered public pages for search engines (wiki decisions/seo D1).
 *
 * Bots never send cookies, so a page opened without a Supabase session cookie is prefetched on
 * the server: the page calls the same service function the /api route calls, with the signed-out
 * viewer, and hands the answers to TanStack Query under the same keys. The client view renders
 * with that data on the server (real HTML) and takes over in the browser. Signed-in visitors
 * load through /api exactly as before.
 *
 * Seeded entries are marked as fetched long ago, so the browser refetches them through /api on
 * mount: the API stays the source of truth and its view events (H3 funnel) still fire.
 */
export async function isSignedOut() {
  return !(await cookies()).getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
}

export function Seeded({
  entries,
  children,
}: {
  entries: [key: QueryKey, data: unknown][];
  children: React.ReactNode;
}) {
  const qc = new QueryClient();
  // Signed out (checked by the caller): `me` is null, so the views don't wait for /api/me.
  qc.setQueryData(meKeys.all, null, { updatedAt: 1 });
  for (const [key, data] of entries) qc.setQueryData(key, data, { updatedAt: 1 });
  return <HydrationBoundary state={dehydrate(qc)}>{children}</HydrationBoundary>;
}
