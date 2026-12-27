"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { notFound, useSearchParams } from "next/navigation";
import { Suspense, useState, useSyncExternalStore } from "react";
import { type Me, meKeys } from "@/features/me/hooks";
import { FolderPage } from "@/features/portfolio/components/folder-page";
import { PortfolioPage } from "@/features/portfolio/components/portfolio-page";
import { PortfolioNotFound, PortfolioSkeleton } from "@/features/portfolio/components/status";
import { portfolioKeys } from "@/features/portfolio/keys";
import { folderPage, portfolioStats, publicPortfolio } from "@/lib/portfolio";
import type { Portfolio, PortfolioBrand, PortfolioFolder, PortfolioVideo } from "@/schemas";

/**
 * The creator portfolio (/@handle) on sample data, without signing in:
 * `/ui-kit/portfolio?page=public|owner|folder|owner-folder|loading|missing`, plus `&data=demo|worst|few|empty`.
 * Dev only, same rule as /ui-kit. Its own query client, so nothing reaches /api until a button that
 * writes is pressed (those fail with 401: nobody is signed in).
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
  const page = params.get("page") ?? "public";
  const data = SAMPLES[(params.get("data") ?? "demo") as keyof typeof SAMPLES] ?? SAMPLES.demo;
  const owner = page.startsWith("owner");
  // "How long ago" is counted from now: render after mount, not during the prerender.
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  if (!mounted) return null;
  const p = data();
  const shown = owner ? p : publicPortfolio(p);
  const folder = page.endsWith("folder") ? folderPage(shown, "gozellik") : null;
  return (
    <Client key={`${page}-${params.get("data")}`} me={owner ? OWNER : null} portfolio={p}>
      {page === "loading" ? (
        <PortfolioSkeleton />
      ) : page === "missing" ? (
        <PortfolioNotFound handle="aysel" />
      ) : folder ? (
        <FolderPage page={folder} editing={owner ? p : undefined} />
      ) : (
        <PortfolioPage portfolio={shown} isOwner={owner} />
      )}
    </Client>
  );
}

function Client({ me, portfolio, children }: { me: Me; portfolio: Portfolio; children: React.ReactNode }) {
  const [client] = useState(() => {
    const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
    qc.setQueryData(meKeys.all, me);
    qc.setQueryData(portfolioKeys.mine, portfolio);
    return qc;
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const OWNER: Me = {
  id: "me",
  email: null,
  role: "creator",
  status: "active",
  full_name: null,
  creator: { id: "c1", handle: "aysel", review_status: "approved" },
  brand: null,
};

// ── Sample data ──────────────────────────────────────────────────────────

const PHOTOS = [
  "aysel-najafova",
  "gulnar-habib",
  "fidan-faraj",
  "ayan-zada",
  "sevim-baghirli",
  "khayala-majidly",
  "seher-huseynova",
  "arzu-aliyeva",
  "phrzali",
  "esmira-heydarova",
  "sehran-musayeva",
  "fiiii-blog",
].map((f) => `/testimonials/${f}-cover.jpg`);

const TITLES = [
  "Yeni ev kolleksiyası: kreslolar evdə necə görünür",
  "Gecə dəri baxımı rutini: 4 addımda təmiz və nəmli dəri",
  "Səhər qəhvəsi və sakit başlanğıc: kafedə bir gün",
  "İşə gedərkən 5 dəqiqəlik təbii gündəlik makiyaj",
  "Bazardakı 3 tonal kremin real işıqda müqayisəsi",
  "Dodaq yağı unboxing və gün ərzində davamlılıq testi",
];
const VIEWS = [
  312_000, 96_000, 71_000, 54_000, 48_000, 39_000, 27_000, 22_000, 18_300, 15_000, 12_000, 9_400,
];

const day = (n: number) => new Date(Date.UTC(2026, 11, 20) - n * 86_400_000).toISOString();

const video = (i: number, over: Partial<PortfolioVideo> = {}): PortfolioVideo => ({
  id: `v${i}`,
  url: "https://www.instagram.com/reel/DExampleAbc/",
  network: "instagram",
  title: TITLES[i % TITLES.length]!,
  own_title: null,
  caption: TITLES[i % TITLES.length]!,
  cover_url: PHOTOS[i % PHOTOS.length]!,
  views: VIEWS[i % VIEWS.length]!,
  likes: Math.round(VIEWS[i % VIEWS.length]! * 0.043),
  comments: 12 + i * 7,
  duration_seconds: 28,
  posted_at: day((i * 17) % 90),
  added_at: day(1),
  foreign: false,
  via_ugcmarket: i === 1 || i === 5,
  brand_ids: [`b${i % 6}`],
  ...over,
});

const BRANDS = ["Kenvue", "San Tortino", "Gül Təmizlik", "DIV Academy", "Berg Drinks", "189 Taksi"];

function build(o: {
  videos: PortfolioVideo[];
  brands: string[];
  folders: {
    name: string;
    slug: string;
    kind?: PortfolioFolder["kind"];
    description?: string;
    pick: number[];
  }[];
  creator?: Partial<Portfolio["creator"]>;
}): Portfolio {
  const brands: PortfolioBrand[] = o.brands.map((name, i) => ({
    id: `b${i}`,
    name,
    avatar_url: null,
    handle: null,
    via_ugcmarket: i === 1,
    editable: i !== 1,
    video_count: o.videos.filter((v) => v.brand_ids.includes(`b${i}`)).length,
  }));
  return {
    creator: {
      id: "c1",
      handle: "aysel",
      display_name: "Aysel Nəcəfova",
      avatar_url: "/testimonials/aysel-najafova.jpg",
      city: "baku",
      bio: "Bakıda yaşayan UGC kreatoram. Gözəllik və ev məhsulları üçün təbii işıqda, səmimi Reels çəkirəm",
      categories: ["beauty", "lifestyle", "home", "food", "fashion"],
      shoot_options: ["at_home", "at_brand_location"],
      paid_open: true,
      barter_open: true,
      repost_open: true,
      review_status: "approved",
      instagram: { handle: "ugcmarket.az", followers: 18_300 },
      ...o.creator,
    },
    videos: o.videos,
    brands,
    folders: o.folders.map((f, i) => {
      const items = f.pick.flatMap((n) => o.videos[n] ?? []);
      return {
        id: `f${i}`,
        kind: f.kind ?? null,
        name: f.name,
        slug: f.slug,
        description: f.description ?? null,
        item_ids: items.map((v) => v.id),
        video_count: items.length,
        total_views: portfolioStats(items).metric === "views" ? portfolioStats(items).total : null,
      };
    }),
    stats: { ...portfolioStats(o.videos), refreshed_at: o.videos.length ? new Date().toISOString() : null },
    editable: true,
  };
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

const DEFAULTS = (best: number[], brands: number[], personal: number[]) => [
  { name: "Ən yaxşı işlər", slug: "en-yaxshi-ishler", kind: "best" as const, pick: best },
  { name: "Brendlər", slug: "brendler", kind: "brands" as const, pick: brands },
  { name: "Şəxsi", slug: "shexsi", kind: "personal" as const, pick: personal },
];

const SAMPLES = {
  demo: () =>
    build({
      videos: range(12).map((i) => video(i)),
      brands: [...BRANDS, "Yeni Brend"],
      folders: [
        ...DEFAULTS(range(10), [3, 4, 5, 6, 7], [8, 9]),
        {
          name: "Gözəllik brendləri üçün",
          slug: "gozellik",
          description: "Dəri baxımı və makiyaj Reels-ləri. Təbii işıq, evdə çəkiliş",
          pick: [1, 2, 3, 4, 5, 6, 7],
        },
      ],
    }),
  /** Long names, missing pictures and numbers, a post from someone else's account. */
  worst: () =>
    build({
      creator: {
        display_name: "Məhəmmədəli-Zülfüqar Əbdülrəhmanzadə-Şıxəlizadə",
        handle: "mehemmedeli.zulfuqar.ebdulreh",
        avatar_url: null,
        bio: "Bakıda yaşayan UGC kreatoram. ".repeat(12).trim(),
        categories: ["beauty", "lifestyle", "home", "food", "fashion", "tech", "travel", "kids", "sport"],
        instagram: { handle: "mehemmedeli.zulfuqar.ebdulreh", followers: 12_840_000 },
      },
      videos: range(14).map((i) =>
        video(i, {
          title: i === 0 ? TITLES.join(". ") : i === 3 ? null : TITLES[i % 6]!,
          cover_url: i % 5 === 2 ? null : PHOTOS[i % 12]!,
          views: i % 3 === 1 ? null : VIEWS[i % 12]! * 40,
          likes: i % 4 === 3 ? null : VIEWS[i % 12]!,
          foreign: i === 6,
        }),
      ),
      brands: [
        "Azərbaycan Beynəlxalq Kosmetika və Ətriyyat Mərkəzi",
        ...BRANDS,
        ...BRANDS.map((b) => `${b} Group`),
      ],
      folders: [
        ...DEFAULTS(range(14), [2, 7], []),
        {
          name: "Beynəlxalq gözəllik və kosmetika brend",
          slug: "gozellik",
          description: "Uzun təsvir. ".repeat(15).trim(),
          pick: range(14),
        },
      ],
    }),
  /** A new creator: two videos without any numbers, one brand. */
  few: () =>
    build({
      creator: {
        bio: null,
        categories: ["beauty"],
        shoot_options: [],
        instagram: null,
        review_status: "pending",
      },
      videos: [
        video(0, { views: null, likes: null, comments: null }),
        video(1, { views: null, likes: null, comments: null }),
      ],
      brands: ["Kenvue"],
      folders: [...DEFAULTS([0, 1], [], []), { name: "Gözəllik", slug: "gozellik", pick: [0] }],
    }),
  empty: () =>
    build({
      creator: { bio: null, avatar_url: null },
      videos: [],
      brands: [],
      folders: [...DEFAULTS([], [], []), { name: "Gözəllik", slug: "gozellik", pick: [] }],
    }),
};
