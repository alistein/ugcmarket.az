"use client";

import { type ApplicationPost, BRAND_PERIODS, type BrandNotificationPrefs } from "@/schemas";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { notFound, useSearchParams } from "next/navigation";
import { Suspense, useState, useSyncExternalStore } from "react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ApplicationsPage } from "@/features/applications/components/dashboard/applications-page";
import {
  applicationKeys,
  type BrandApplication,
  type BrandOverview,
  brandOverviewKey,
} from "@/features/applications/hooks";
import { HomePage } from "@/features/brands/components/dashboard/home-page";
import { DashboardProfile } from "@/features/brands/components/dashboard/profile-page";
import { brandKeys, type MyBrand } from "@/features/brands/hooks";
import { type Feed, notificationKeys } from "@/features/brands/notification-hooks";
import { NewCampaignPage } from "@/features/campaigns/components/campaign-form";
import { ListingsPage } from "@/features/campaigns/components/dashboard/listings-page";
import type { MyCampaign } from "@/features/campaigns/hooks";
import { campaignKeys } from "@/features/campaigns/keys";
import { NotificationsPage } from "@/features/brands/components/dashboard/notifications-page";
import { SettingsPage } from "@/features/me/components/settings-page";
import { InviteView } from "@/features/team/components/invite-view";
import { TeamPage } from "@/features/team/components/team-page";
import { type InvitePreview, type Team, teamKeys } from "@/features/team/hooks";
import { creatorKeys } from "@/features/creators/hooks";
import { meKeys } from "@/features/me/keys";

/**
 * The real brand dashboard pages (Əsas, Elanlar, Müraciətlər, Brend profili, Parametrlər) on sample data, without signing
 * in: `/ui-kit/dashboard/pages?page=home|listings|new|applications|notifications|team|invite|profile|settings`. Dev only, same rule as /ui-kit. The
 * data sits in its own query client and never refetches, so nothing here reaches /api until a button
 * that writes is pressed (those fail with 401: nobody is signed in).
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
  const page = useSearchParams().get("page") ?? "listings";
  const [client] = useState(seeded);
  // Dates are formatted against "now": render after mount, not during the prerender.
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  if (!mounted) return null;
  if (page === "invite")
    return (
      <QueryClientProvider client={client}>
        <InviteView token="demo" />
      </QueryClientProvider>
    );
  return (
    <QueryClientProvider client={client}>
      <DashboardShell>
        {page === "profile" ? (
          <DashboardProfile brand={BRAND} />
        ) : page === "settings" ? (
          <SettingsPage />
        ) : page === "new" ? (
          <NewCampaignPage />
        ) : page === "notifications" ? (
          <NotificationsPage />
        ) : page === "team" ? (
          <TeamPage />
        ) : page === "home" ? (
          <HomePage />
        ) : page === "applications" ? (
          <ApplicationsPage />
        ) : (
          <ListingsPage />
        )}
      </DashboardShell>
    </QueryClientProvider>
  );
}

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString();
const date = (offset: number) => day(offset).slice(0, 10);

const BRAND: MyBrand = {
  id: "b1",
  slug: "nur-kafe",
  name: "Nur Kafe",
  logo_url: null,
  category: "food",
  website: "https://nurkafe.az",
  about: "Bakının mərkəzində ailəvi kafe. Səhər yeməyi, şirniyyat və ixtisaslaşmış qəhvə",
  review_status: "rejected",
  review_reason: "Loqo oxunmur. Daha aydın loqo yükləyin və saytın ünvanını yoxlayın",
  created_at: day(-40),
  role: "owner",
  brand_contacts: { instagram: "nurkafe", phone: "+994501234567", email: "info@nurkafe.az" },
};

function listing(i: number, p: Partial<MyCampaign>): MyCampaign {
  return {
    id: `c${i}`,
    slug: null,
    title: "Yeni səhər yeməyi menyusu üçün Reels",
    description: "Kafemizin yeni menyusunu göstərən qısa video",
    status: "published",
    category: "food",
    review_reason: null,
    views: 0,
    new_applications: 0,
    deliverables: [{ format: "reels", count: 1 }],
    compensation_type: "money",
    compensation_value: 150,
    currency: "AZN",
    deadline: date(12),
    created_at: day(-i * 3),
    published_at: day(-i * 3 + 1),
    archived_at: null,
    compensation_details: null,
    gift_type: "none",
    city: "baku",
    applications: [{ count: 0 }],
    recent_applicants: [],
    ...p,
  };
}

const LISTINGS: MyCampaign[] = [
  listing(1, {
    applications: [{ count: 14 }],
    deadline: date(2),
    views: 912,
    new_applications: 3,
    creators_needed: 3,
    recent_applicants: [
      { creator: { display_name: "Aysel Məmmədova", avatar_url: null } },
      { creator: { display_name: "Murad Həsənov", avatar_url: null } },
      { creator: { display_name: "Leyla Quliyeva", avatar_url: null } },
    ],
  }),
  listing(2, {
    title: "Qış kolleksiyası: stories seriyası və bir post, uzun başlıqlı elan necə görünür deyə yoxlayırıq",
    category: "fashion",
    compensation_type: "barter",
    compensation_value: null,
    applications: [{ count: 3 }],
    deliverables: [
      { format: "stories", count: 3 },
      { format: "post", count: 1 },
    ],
  }),
  listing(3, {
    title: "Açılış günü üçün kreator axtarırıq",
    status: "pending_review",
    compensation_type: "bid",
    compensation_value: null,
    published_at: null,
  }),
  listing(4, { title: "Desert menyusu", status: "paused", applications: [{ count: 7 }], deadline: date(0) }),
  listing(5, {
    title: "Endirim kampaniyası",
    status: "rejected",
    review_reason: "Ödəniş məbləği göstərilməyib. Məbləği əlavə edib yenidən göndərin",
    published_at: null,
  }),
  listing(6, { title: null, status: "draft", deadline: null, category: null, published_at: null }),
  listing(7, { title: "Yay terrası", status: "closed", applications: [{ count: 21 }], deadline: date(-9) }),
  listing(8, {
    title: "Köhnə elan",
    status: "closed",
    archived_at: day(-2),
    applications: [{ count: 5 }],
    deadline: date(-30),
  }),
];

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const FEED: Feed = {
  unread: 3,
  items: [
    { kind: "new_application", data: { name: "Aysel Məmmədova", title: LISTINGS[0]!.title! }, at: 4 },
    { kind: "post_submitted", data: { name: "Murad Həsənov", title: LISTINGS[1]!.title! }, at: 52 },
    { kind: "team_joined", data: { name: "Leyla Quliyeva" }, at: 180 },
    { kind: "listing_approved", data: { title: "Desert menyusu" }, at: 60 * 26, read: true },
    { kind: "deadline_soon", data: { title: LISTINGS[0]!.title! }, at: 60 * 30, read: true },
    { kind: "listing_rejected", data: { title: "Endirim kampaniyası" }, at: 60 * 50, read: true },
    { kind: "new_application", data: { title: "Yay terrası" }, at: 60 * 24 * 6, read: true },
    { kind: "brand_rejected", data: {}, at: 60 * 24 * 9, read: true },
  ].map((n, i) => ({
    id: `n${i}`,
    kind: n.kind as Feed["items"][number]["kind"],
    campaign_id: "c1",
    application_id: null,
    data: n.data,
    created_at: ago(n.at),
    read_at: n.read ? ago(n.at - 1) : null,
  })),
};

function seeded() {
  const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  qc.setQueryData(meKeys.all, {
    id: "u1",
    email: "info@nurkafe.az",
    role: "brand",
    status: "active",
    full_name: "Nigar Əliyeva",
    creator: null,
    brand: {
      id: BRAND.id,
      slug: BRAND.slug,
      name: BRAND.name,
      review_status: BRAND.review_status,
      role: BRAND.role,
    },
  });
  qc.setQueryData(brandKeys.mine, BRAND);
  qc.setQueryData<BrandNotificationPrefs>(notificationKeys.prefs("u1"), {
    new_application_mode: "capped5",
    daily_summary: true,
    post_submitted: true,
    deadline_soon: false,
    team_joined: true,
  });
  qc.setQueryData(notificationKeys.feed("u1"), FEED);
  qc.setQueryData(campaignKeys.mine, LISTINGS);
  for (const c of LISTINGS) {
    qc.setQueryData(campaignKeys.own(c.id), {
      ...c,
      brand_id: BRAND.id,
      description:
        "Kafemizin yeni səhər yeməyi menyusunu göstərən 30 saniyəlik Reels lazımdır. Çəkiliş kafedə aparılır, yeməklər bizdəndir.\n\nVideoda menyudan ən azı üç yemək görünməlidir.",
      collaboration_model: "post",
      network: "instagram",
      creators_needed: 3,
      min_followers: 5000,
      requirements: "Bakıda yaşayan, yemək və lifestyle mövzusunda paylaşım edən kreatorlar",
      usage_rights: "Videonu öz səhifəmizdə 6 ay paylaşa bilərik",
    });
  }
  qc.setQueryData(applicationKeys.brand, APPLICATIONS);
  // The applicant sheet reads the portfolio from the public profile: every second creator has one.
  APPLICATIONS.forEach((a, i) => {
    const c = a.creator;
    if (!c) return;
    const own = c.creator_socials[0]!.handle;
    qc.setQueryData(creatorKeys.public(c.handle, "u1"), {
      ...c,
      bio: "Bakıda yemək və kafe məkanları haqqında Reels çəkirəm. Montajı özüm edirəm, təhvil 3 gün ərzində",
      paid_open: true,
      barter_open: i % 3 !== 0,
      repost_open: false,
      portfolio_items:
        i % 2
          ? []
          : [190200, 64300, 12800, 5400, 48100].map((views, n) => ({
              id: `p${i}-${n}`,
              url: "https://www.instagram.com/reel/demo/",
              network: "instagram",
              title: `Reels ${n + 1}`,
              position: n,
              portfolio_item_stats: {
                owner_handle: own,
                views,
                likes: Math.round(views * 0.031),
                comments: Math.round(views * 0.002),
                posted_at: day(-n * 9),
                fetched_at: day(-1),
              },
            })),
    });
  });
  for (const p of BRAND_PERIODS) qc.setQueryData([...brandOverviewKey, p], OVERVIEW);
  qc.setQueryData(teamKeys.mine, TEAM);
  qc.setQueryData(teamKeys.invite("demo"), INVITE);
  return qc;
}

const PEOPLE = [
  ["Nigar Əliyeva", "nigar", "baku", 48200, 12400],
  ["Elvin Məmmədov", "elvin.m", "baku", 12900, 5300],
  ["Aysel Həsənli-Qurbanova", "aysel.hasanli", "ganja", 215000, 64000],
  ["Rəşad Quliyev", "rashad", "sumgait", 7400, 2100],
  ["Leyla", "leyla_food", "baku", 31000, 9800],
] as const;
const STATUSES = ["new", "new", "accepted", "accepted", "declined", "new"] as const;

/**
 * The accepted creators' videos (spec "Collaboration video"): a2 with numbers and a cover, already
 * opened; a3 just sent, the numbers not read yet; a8 with numbers, not opened. The other accepted
 * ones have not shared a video yet.
 */
const VIDEOS: Record<number, Partial<ApplicationPost>> = {
  2: {
    thumbnail_url: "/testimonials/gulnar-habib-cover.jpg",
    views: 48210,
    likes: 1960,
    comments: 84,
    posted_at: day(-3),
    stats_at: day(-0.2),
    seen_by_brand_at: day(-1),
  },
  3: {},
  8: {
    thumbnail_url: "/testimonials/fidan-faraj-cover.jpg",
    views: 12740,
    likes: 512,
    comments: 23,
    posted_at: day(-1),
    stats_at: day(-0.1),
  },
};

const APPLICATIONS = Array.from({ length: 17 }, (_, i): BrandApplication => {
  const [name, handle, city, followers, views] = PEOPLE[i % PEOPLE.length]!;
  const c = LISTINGS[[0, 0, 0, 1, 2, 3][i % 6]!]!;
  const status = STATUSES[i % STATUSES.length]!;
  return {
    id: `a${i}`,
    message:
      i % 3 === 0
        ? "Salam! Kafenizi tez-tez ziyarət edirəm, menyunu çox bəyənirəm. Oxşar videolarım profilimdə var, istəsəniz nümunə göndərə bilərəm."
        : null,
    bid_amount: c.compensation_type === "bid" ? 120 + i * 10 : null,
    created_at: day(-i * 0.7 - 0.05),
    creator: {
      id: `cr${i}`,
      handle: `${handle}${i}`,
      display_name: name,
      avatar_url: null,
      gender: null,
      birth_year: null,
      skills: [],
      shoot_options: ["at_home", "at_brand_location"],
      city,
      categories: ["lifestyle", "beauty", "fashion", "food", "travel", "tech"],
      creator_socials: [{ network: "instagram", handle, followers, avg_views: views }],
      creator_social_stats: null,
    },
    contact: { instagram: handle, phone: i % 4 === 3 ? null : "+994 50 123 45 67" },
    campaign: {
      id: c.id,
      title: c.title,
      category: c.category,
      compensation_type: c.compensation_type,
      published_at: c.published_at,
    },
    brand_status: status,
    brand_note: status === "accepted" ? "Keçən ay bizimlə işləyib, video yaxşı alınmışdı" : null,
    brand_seen_at: status === "new" && i < 6 ? null : day(-i * 0.5),
    posts:
      i in VIDEOS
        ? [
            {
              id: `p${i}`,
              url: "https://www.instagram.com/reel/demo/",
              created_at: day(-i * 0.3),
              thumbnail_url: null,
              views: null,
              likes: null,
              comments: null,
              posted_at: null,
              stats_at: null,
              in_portfolio: true,
              seen_by_brand_at: null,
              ...VIDEOS[i],
            },
          ]
        : [],
  } as BrandApplication;
});

const OVERVIEW: BrandOverview = {
  stats: {
    open_listings: { total: 2, series: [0, 1, 1, 1, 2, 2, 3, 3, 3, 2, 2, 2] },
    applications: { total: 45, series: [0, 1, 0, 3, 2, 5, 4, 7, 3, 6, 9, 5] },
    new_applications: { total: 4, series: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 2] },
    views: { total: 3940, series: [0, 40, 120, 210, 260, 300, 340, 380, 420, 560, 610, 700] },
  },
  attention: {
    ending_soon: 1,
    rejected: 1,
    in_review: 1,
    no_applications: 0,
    drafts: 1,
    brand: "rejected",
    first_listing: false,
  },
  open_listings: [
    {
      id: "c1",
      title: LISTINGS[0]!.title,
      applications: 14,
      creators_needed: 10,
      deadline: date(2),
      published_at: day(-3),
    },
    {
      id: "c2",
      title: LISTINGS[1]!.title,
      applications: 3,
      creators_needed: 8,
      deadline: date(12),
      published_at: day(-9),
    },
  ],
};

const TEAM: Team = {
  role: "owner",
  members: [
    {
      id: "u1",
      name: "Nigar Əliyeva",
      email: "info@nurkafe.az",
      role: "owner",
      joined_at: day(-40),
      last_sign_in_at: day(-0.02),
      is_me: true,
    },
    {
      id: "u2",
      name: "Aysel Həsənli-Qurbanova",
      email: "aysel.hasanli-qurbanova@nurkafe-restoranlar-qrupu.az",
      role: "member",
      joined_at: day(-12),
      last_sign_in_at: day(-3),
      is_me: false,
    },
    {
      id: "u3",
      name: null,
      email: "elvin@nurkafe.az",
      role: "owner",
      joined_at: day(-5),
      last_sign_in_at: null,
      is_me: false,
    },
  ],
  invites: [
    { id: "i1", email: "marketinq@nurkafe.az", role: "member", created_at: day(-1), expires_at: day(6) },
  ],
};

const INVITE: InvitePreview = {
  brand_name: BRAND.name,
  logo_url: null,
  email: "ma••••••@nurkafe.az",
  role: "member",
  state: "valid",
};
