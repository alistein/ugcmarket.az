"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { notFound, useSearchParams } from "next/navigation";
import { Suspense, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { applicationKeys } from "@/features/applications/hooks";
import { ChatContext, type ChatEntry } from "@/features/chat/chat-context";
import { creatorKeys } from "@/features/creators/hooks";
import { type Me, meKeys } from "@/features/me/hooks";
import { FolderPage } from "@/features/portfolio/components/folder-page";
import { MyPage } from "@/features/portfolio/components/my-page";
import { PortfolioPage } from "@/features/portfolio/components/portfolio-page";
import { PortfolioNotFound, PortfolioSkeleton } from "@/features/portfolio/components/status";
import { useMyPortfolio } from "@/features/portfolio/hooks";
import { portfolioKeys } from "@/features/portfolio/keys";
import { folderPage, publicPortfolio } from "@/lib/portfolio-folders";
import type { Portfolio } from "@/schemas";
import { createSampleApi, SAMPLE_CREATOR } from "./sample-api";
import { SAMPLES, video } from "./sample-data";

/**
 * The creator portfolio (/@handle) on sample data, without signing in:
 * `/ui-kit/portfolio?page=public|owner|folder|owner-folder|owner-me|loading|missing`, plus
 * `&data=demo|worst|few|nobrands|old|rejected|empty` and `&folder=<slug>`. `owner-me` is /me, which leads to `owner`. Its links and its saving work, all inside this tab (sample-api.ts). Dev only, same rule
 * as /ui-kit.
 */
export default function Page() {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_SHOW_UI_KIT !== "1") notFound();
  return (
    <Suspense>
      <Preview />
    </Suspense>
  );
}

const noop = () => () => {};

function Preview() {
  const params = useSearchParams();
  const owner = (params.get("page") ?? "").startsWith("owner");
  const sample = params.get("data") ?? "demo";
  // "How long ago" is counted from now: render after mount, not during the prerender.
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  if (!mounted) return null;
  const data = SAMPLES[sample as keyof typeof SAMPLES] ?? SAMPLES.demo;
  return (
    <Client key={`${owner}-${sample}`} me={owner ? ownerOf(data()) : null} data={data}>
      <Screen owner={owner} />
    </Client>
  );
}

function Screen({ owner }: { owner: boolean }) {
  const params = useSearchParams();
  const router = useContext(AppRouterContext);
  const { data: p } = useMyPortfolio(true);
  const page = params.get("page") ?? "public";

  // The sample has no page at /@handle: the page's own links and redirects open the same page here instead.
  const here = (href: string) => {
    const url = new URL(href, window.location.origin);
    const [, handle, slug] = decodeURIComponent(url.pathname).match(/\/@([^/]+)(?:\/([^/]+))?$/) ?? [];
    if (!p || handle !== p.creator.handle) return null;
    const query = new URLSearchParams({ page: (owner ? "owner" : "public") as string });
    if (slug) {
      query.set("page", owner ? "owner-folder" : "folder");
      query.set("folder", slug);
    }
    const data = params.get("data");
    const view = url.searchParams.get("view");
    if (data) query.set("data", data);
    if (view) query.set("view", view);
    return `${window.location.pathname}?${query}${url.hash}`;
  };
  const onLink = (e: React.MouseEvent) => {
    const link = (e.target as Element).closest?.("a");
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const to = here(link.href);
    if (!to) return;
    e.preventDefault();
    e.stopPropagation();
    router?.push(to);
  };

  if (!p) return null;
  const shown = owner ? p : publicPortfolio(p);
  const folder = page.endsWith("folder") ? folderPage(shown, params.get("folder") ?? "gozellik") : null;
  const editing = owner && params.get("view") !== "public" ? p : undefined;
  return (
    <AppRouterContext.Provider
      value={
        router && {
          ...router,
          push: (href, options) => router.push(here(href) ?? href, options),
          replace: (href, options) => router.replace(here(href) ?? href, options),
        }
      }
    >
      <div className="contents" onClickCapture={onLink}>
        {page === "loading" ? (
          <PortfolioSkeleton />
        ) : page === "owner-me" ? (
          <MyPage />
        ) : page === "missing" ? (
          <PortfolioNotFound handle="aysel" />
        ) : folder ? (
          <FolderPage page={folder} editing={editing} />
        ) : (
          <PortfolioPage portfolio={shown} isOwner={owner} />
        )}
      </div>
    </AppRouterContext.Provider>
  );
}

/** Its own query client, and the owner's requests answered by the sample instead of the server. */
function Client({ me, data, children }: { me: Me; data: () => Portfolio; children: React.ReactNode }) {
  const [{ client, answer }] = useState(() => {
    const portfolio = data();
    const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
    qc.setQueryData(meKeys.all, me);
    qc.setQueryData(portfolioKeys.mine, portfolio);
    qc.setQueryData(applicationKeys.mine, []);
    const answer = createSampleApi(portfolio, (n) => video(n, { brand_ids: [] }));
    if (me) qc.setQueryData(creatorKeys.mine, answer("GET", SAMPLE_CREATOR, undefined));
    // Adding a video also asks again who is signed in: here that is always the sample creator.
    const invalidate = qc.invalidateQueries.bind(qc);
    qc.invalidateQueries = (filters, options) =>
      (filters?.queryKey as unknown) === meKeys.all ? Promise.resolve() : invalidate(filters, options);
    return { client: qc, answer };
  });
  useEffect(() => {
    const real = window.fetch;
    window.fetch = async (input, init) => {
      if (typeof input !== "string" || !input.startsWith(SAMPLE_CREATOR)) return real(input, init);
      await new Promise((done) => setTimeout(done, 400));
      const json = init?.body ? JSON.parse(String(init.body)) : undefined;
      return Response.json({ data: answer(init?.method ?? "GET", input, json) });
    };
    return () => {
      window.fetch = real;
    };
  }, [answer]);
  return (
    <QueryClientProvider client={client}>
      <ChatContext value={CHAT}>{children}</ChatContext>
    </QueryClientProvider>
  );
}

/** A creator with one unread chat: the tab bar and the account menu show Mesajlar. */
const CHAT: ChatEntry = { unread: 1, has: () => false, open: () => {} };

/** The signed-in creator is always the one on the page: the samples have different handles. */
const ownerOf = (p: Portfolio): Me => ({
  id: "me",
  email: null,
  role: "creator",
  status: "active",
  full_name: null,
  creator: { id: "c1", handle: p.creator.handle, review_status: "approved" },
  brand: null,
});
