import type { Portfolio, PortfolioBrand, PortfolioFolder, PortfolioVideo } from "@/schemas";
import { recount, sampleId } from "./sample-api";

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
  "Qış üçün 3 rahat və isti geyim kombinasiyası",
  "Tədbirə hazırlıq: evdə 10 dəqiqəyə saç düzümü",
  "Yeni ətirin ilk təəssüratı: qoxusu və qalıcılığı",
  "Həftəsonu çantamda nələr var",
  "Şəhərdə bir gün: sevdiyim 4 məkan",
  "Çəkiliş günü kadrarxası: işıq, fon və hazırlıq",
];
const VIEWS = [
  312_000, 96_000, 71_000, 54_000, 48_000, 39_000, 27_000, 22_000, 18_300, 15_000, 12_000, 9_400,
];

const day = (n: number) => new Date(Date.UTC(2026, 11, 20) - n * 86_400_000).toISOString();

export const video = (i: number, over: Partial<PortfolioVideo> = {}): PortfolioVideo => ({
  id: sampleId(1, i),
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
  brand_page: false,
  via_ugcmarket: i === 1 || i === 5,
  // The last ones were made for nobody: they are not in "Əməkdaşlıqlar".
  brand_ids: i < 8 ? [sampleId(3, i % 6)] : [],
  ...over,
});

/** Logos on a white square, as a brand's Instagram picture would be. */
const LOGOS: Record<string, string> = {
  Ashrafi: "ashrafi",
  "San Tortino": "san-tortino-bakery",
  "Gül Təmizlik": "gul-temizlik",
  "DIV Academy": "div",
  "Berg Drinks": "berg",
  "189 Taksi": "189-taxi",
};
const BRANDS = Object.keys(LOGOS);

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
    id: sampleId(3, i),
    name,
    avatar_url: LOGOS[name] ? `/ui-kit/brands/${LOGOS[name]}.webp` : null,
    handle: null,
    via_ugcmarket: i === 1,
    editable: i !== 1,
    video_count: 0,
  }));
  return recount({
    creator: {
      id: "c1",
      handle: "aysel",
      display_name: "Aysel Nəcəfova",
      avatar_url: "/testimonials/aysel-najafova.jpg",
      city: "baku",
      bio: "Bakıda yaşayan UGC kreatoram. Gözəllik və ev məhsulları üçün təbii işıqda, səmimi Reels çəkirəm",
      categories: [
        "beauty",
        "lifestyle",
        "home",
        "food",
        "fashion",
        "travel",
        "family",
        "health",
        "shopping",
      ],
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
    folders: o.folders.map((f, i) => ({
      id: sampleId(2, i),
      kind: f.kind ?? null,
      name: f.name,
      slug: f.slug,
      description: f.description ?? null,
      item_ids: f.pick.map((n) => sampleId(1, n)),
      video_count: 0,
      total_views: null,
    })),
    editable: true,
  });
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** What creators started with until 2026-12-28. Only some still have them. */
const STARTING = (best: number[], brands: number[], personal: number[], texts: string[] = []) => [
  {
    name: "Ən yaxşı işlər",
    slug: "en-yaxsi-isler",
    kind: "best" as const,
    pick: best,
    description: texts[0],
  },
  { name: "Brendlər", slug: "brendler", kind: "brands" as const, pick: brands, description: texts[1] },
  { name: "Şəxsi", slug: "shexsi", kind: "personal" as const, pick: personal, description: texts[2] },
];

/** `&data=` of the previews: the creator portfolio and the applicant window. */
export const SAMPLES: Record<string, () => Portfolio> = {
  demo: () =>
    build({
      // The fourth is on the brand's own page: it shows its views and isn't in the totals.
      videos: range(12).map((i) => video(i, { brand_page: i === 3 })),
      brands: [...BRANDS, "Yeni Brend"],
      folders: [
        {
          name: "Gözəllik brendləri üçün",
          slug: "gozellik",
          description: "Dəri baxımı və makiyaj Reels-ləri. Təbii işıq, evdə çəkiliş",
          pick: [1, 2, 3, 4, 5, 6, 7],
        },
      ],
    }),
  /** The same creator before the first brand and the first folder of their own. */
  nobrands: () => {
    const p = SAMPLES.demo();
    const videos = p.videos.map((v) => ({ ...v, brand_ids: [], via_ugcmarket: false }));
    return recount({ ...p, videos, brands: [], folders: [] });
  },
  /** Kept two of the starting folders: their best works are the feed. */
  old: () =>
    build({
      videos: range(12).map((i) => video(i)),
      brands: BRANDS,
      folders: STARTING(
        range(10),
        [3, 4, 5],
        [],
        [
          "Ən çox baxılan və ən çox bəyənilən Reels-lərim",
          "Brendlər üçün çəkdiyim reklam və məhsul videoları",
        ],
      ),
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
          // The server leaves out the numbers of someone else's post (portfolio-build.ts).
          ...(i === 6 && { foreign: true, views: null, likes: null, comments: null }),
          brand_page: i === 3,
        }),
      ),
      brands: [
        "Azərbaycan Beynəlxalq Kosmetika və Ətriyyat Mərkəzi",
        ...BRANDS,
        ...BRANDS.map((b) => `${b} Group`),
      ],
      folders: [
        ...STARTING(range(14), [2, 7], []),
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
        video(1, { views: null, likes: null, comments: null, brand_ids: [] }),
      ],
      brands: ["Kenvue"],
      folders: [{ name: "Gözəllik", slug: "gozellik", pick: [0] }],
    }),
  rejected: () => {
    const p = SAMPLES.demo();
    return { ...p, creator: { ...p.creator, review_status: "rejected" } };
  },
  /** Right after signing up. The Instagram account wasn't found. */
  empty: () =>
    build({
      creator: {
        bio: null,
        avatar_url: null,
        review_status: "pending",
        instagram: { handle: "aysel.yanlis", followers: null },
      },
      videos: [],
      brands: [],
      folders: [],
    }),
};
