import type { ChatListing, ChatSide, ChatSummary } from "@/features/chat/types";
import type { BrandApplication, MyApplication } from "@/features/applications/hooks";
import type { ApplicationPost } from "@/schemas";
import {
  APPLICATION_ID,
  AYSEL_APPLICATIONS,
  CREATOR_NAME,
  LISTING,
  DESSERT_ID,
  TITLES,
  LEYLA_APPLICATIONS,
  OPENING_ID,
  type SampleMessage,
  type Scenario,
} from "./scenario";

/** Sample people and listings for the chat walkthrough. */
export const BRAND_NAME = "Nur Kafe";
export { CREATOR_NAME, LISTING };
const INSTAGRAM = { brand: "nurkafe", creator: "aysel.mammadova" };

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

type SampleListing = Omit<ChatListing, "application_id" | "result" | "post_url">;
const MAIN: SampleListing = {
  id: "c1",
  title: LISTING,
  compensation_type: "money",
  compensation_value: 150,
  currency: "AZN",
  gift_type: null,
  deliverables: [{ format: "reels", count: 1 }],
  deadline: daysAgo(-6).slice(0, 10),
};
/** What Aysel and Leyla applied to; everybody else applied to the first one. */
const LISTINGS: Record<string, SampleListing> = {
  [APPLICATION_ID]: MAIN,
  [DESSERT_ID]: {
    ...MAIN,
    id: "c2",
    title: TITLES[DESSERT_ID]!,
    compensation_type: "barter",
    compensation_value: null,
    gift_type: "service",
    deliverables: [{ format: "stories", count: 3 }],
    deadline: daysAgo(-14).slice(0, 10),
  },
  [OPENING_ID]: {
    ...MAIN,
    id: "c3",
    title: TITLES[OPENING_ID]!,
    compensation_value: 200,
    deadline: daysAgo(-2).slice(0, 10),
  },
  a2b: {
    ...MAIN,
    id: "c2",
    title: TITLES.a2b!,
    compensation_type: "barter",
    compensation_value: null,
    gift_type: "service",
    deliverables: [{ format: "stories", count: 3 }],
    deadline: daysAgo(-14).slice(0, 10),
  },
  a2c: {
    ...MAIN,
    id: "c3",
    title: TITLES.a2c!,
    compensation_value: 200,
    deadline: daysAgo(-2).slice(0, 10),
  },
  a2d: {
    ...MAIN,
    id: "c4",
    title: TITLES.a2d!,
    compensation_value: 250,
    deliverables: [{ format: "reels", count: 2 }],
    deadline: daysAgo(-20).slice(0, 10),
  },
};

/** What the brand had decided before the walkthrough starts. */
const DECIDED: Partial<Record<string, "accepted" | "declined">> = {
  a1: "accepted",
  a2: "accepted",
  a2b: "accepted",
  a2c: "declined",
};
const resultOf = (s: Scenario, id: string) =>
  s.results[id] !== undefined ? s.results[id] : (DECIDED[id] ?? null);
const videoOf = (s: Scenario, id: string) =>
  s.posts[id] ?? (id === "a2" ? "https://www.instagram.com/reel/demo/" : undefined);

const listingsOf = (s: Scenario, ids: string[]): ChatListing[] =>
  ids.map((id) => ({
    ...(LISTINGS[id] ?? MAIN),
    application_id: id,
    result: resultOf(s, id),
    post_url: videoOf(s, id) ?? null,
  }));
const ayselListings = (s: Scenario) => listingsOf(s, AYSEL_APPLICATIONS);

export const post = (url: string | undefined, id = APPLICATION_ID): ApplicationPost | null =>
  url
    ? {
        id: `p-${id}`,
        url,
        created_at: daysAgo(0),
        // Numbers from the start, so the videos tab shows its statistics (real ones arrive a little later).
        thumbnail_url: "/testimonials/gulnar-habib-cover.jpg",
        views: 48210,
        likes: 1960,
        comments: 84,
        posted_at: daysAgo(0.1),
        stats_at: daysAgo(0),
        in_portfolio: true,
        seen_by_brand_at: null,
      }
    : null;

const PEOPLE = [
  [CREATOR_NAME, INSTAGRAM.creator, 48200, 12400],
  ["Elvin Məmmədov", "elvin.m", 12900, 5300],
  ["Leyla Həsənova", "leyla_food", 31000, 9800],
  ["Rəşad Quliyev", "rashad", 7400, 2100],
] as const;

const MESSAGES: Record<string, string> = {
  a1: "Salam! Səhər yeməyi mövzusunda Reels çəkirəm, sizinlə işləmək istərdim",
  a2: "Salam! Səhər yeməkləri haqqında silsilə videolarım var, sizin menyunu da çəkmək istərdim",
  a2b: "Desertləriniz üçün üç Stories hazırlaya bilərəm",
  a2d: "Qış menyunuzu da çəkmək istərdim. İki Reels üçün ideyam hazırdır",
  a3: "Salam! Kafe və restoranlar üçün videolar çəkirəm",
  [APPLICATION_ID]:
    "Salam! Kafenizi tez-tez ziyarət edirəm. Səhər yeməyi haqqında oxşar videolarım profilimdə var",
  [DESSERT_ID]: "Desertlərinizi izləyicilərimə göstərmək istəyirəm",
};

const LEYLA_APPLIED: Partial<Record<string, number>> = { a2: 9.1, a2b: 4.3, a2c: 4.2, a2d: 1.4 };
/** Aysel applied the day before the conversation starts, the others last week. */
function appliedAt(s: Scenario, id: string) {
  const mine = AYSEL_APPLICATIONS.indexOf(id);
  if (mine < 0) return daysAgo(LEYLA_APPLIED[id] ?? 5.2 + Number(id[1]));
  const first = s.messages.find((m) => AYSEL_APPLICATIONS.includes(m.application_id));
  const start = first ? Date.parse(first.created_at) : Date.now();
  return new Date(start - 86_400_000 * (1 + mine / 10)).toISOString();
}

/** What the creator wrote when applying, as the first message of the chat. */
const applied = (s: Scenario, id: string): SampleMessage[] =>
  MESSAGES[id]
    ? [
        {
          id: `applied-${id}`,
          kind: "text",
          side: "creator",
          application_id: id,
          application: true,
          text: MESSAGES[id],
          created_at: appliedAt(s, id),
        },
      ]
    : [];

export function brandApplications(s: Scenario): BrandApplication[] {
  const rows = [
    ...ayselListings(s).map((l) => ({
      id: l.application_id,
      person: 0,
      listing: l,
      sent: appliedAt(s, l.application_id),
    })),
    ...listingsOf(s, ["a1", ...LEYLA_APPLICATIONS, "a3"]).map((l) => ({
      id: l.application_id,
      person: Number(l.application_id[1]),
      listing: l,
      sent: appliedAt(s, l.application_id),
    })),
  ];
  return rows.map(({ id, person, listing, sent }) => {
    const [name, handle, followers, views] = PEOPLE[person]!;
    const video = post(videoOf(s, id), id);
    const brand_status = resultOf(s, id) ?? "new";
    return {
      id,
      message: MESSAGES[id] ?? null,
      bid_amount: null,
      created_at: sent,
      creator: {
        id: `cr${person}`,
        handle: `${handle.replace(".", "-")}-demo`,
        display_name: name,
        avatar_url: null,
        gender: null,
        birth_year: null,
        skills: [],
        shoot_options: ["at_home", "at_brand_location"],
        city: "baku",
        categories: ["food", "lifestyle", "travel"],
        creator_socials: [{ network: "instagram", handle, followers, avg_views: views }],
        creator_social_stats: null,
      },
      contact: { instagram: handle },
      campaign: {
        id: listing.id,
        title: listing.title,
        category: "food",
        compensation_type: listing.compensation_type,
        published_at: daysAgo(12),
      },
      brand_status,
      brand_note: null,
      brand_seen_at: brand_status !== "new" || id === "a2d" || s.opened.includes(id) ? daysAgo(0) : null,
      posts: video ? [video] : [],
    } as unknown as BrandApplication;
  });
}

export function myApplications(s: Scenario): MyApplication[] {
  return ayselListings(s).map((l) => {
    const { result } = l;
    const accepted = result === "accepted";
    const events: MyApplication["progress"]["events"] = ["sent", "seen", ...(result ? [result] : [])];
    const sent = appliedAt(s, l.application_id);
    return {
      id: l.application_id,
      bid_amount: null,
      created_at: sent,
      campaign: {
        id: l.id,
        title: l.title,
        status: "published",
        deadline: null,
        compensation_type: l.compensation_type as "money",
        currency: "AZN",
        brand: { name: BRAND_NAME, logo_url: null, instagram: accepted ? INSTAGRAM.brand : null },
        compensation_value: accepted ? l.compensation_value : null,
        gift_type: l.gift_type as null,
        compensation_details: null,
        deliverables: accepted ? (l.deliverables as { format: "reels"; count: number }[]) : null,
        requirements: null,
      },
      post: post(s.posts[l.application_id], l.application_id),
      result,
      result_reason: result === "declined" ? "filled" : null,
      result_note: null,
      result_at: result ? daysAgo(0) : null,
      selection: null,
      progress: {
        stage: result ? "result" : "seen",
        latest: result ?? "seen",
        latest_at: daysAgo(0),
        events,
        at: Object.fromEntries(events.map((e) => [e, e === "sent" ? sent : daysAgo(0)])),
        times: {},
        listing_open: true,
      },
    };
  });
}

/** Everything written in an application's chat so far, without what came with the application itself. */
const talkOf = (s: Scenario, id: string) =>
  [...talks(), ...s.messages].filter((m) => m.application_id === id);
/** The brand wrote or accepted, and has not declined: only then the creator can write (D3). */
export const creatorCanWrite = (s: Scenario, id: string) =>
  resultOf(s, id) !== "declined" && talkOf(s, id).some((m) => m.side === "brand" && m.kind !== "declined");

/** Up to where the other side has read `side`'s messages, from how many of them it has not seen yet. */
function readUntil(s: Scenario, id: string, side: ChatSide, unseen = 0) {
  const mine = talkOf(s, id).filter((m) => m.side === side && m.kind !== "accepted");
  return mine.at(-1 - unseen)?.created_at ?? null;
}

const said = (
  application_id: string,
  days: number,
  side: ChatSide,
  text: string,
  author?: string,
): SampleMessage => ({
  id: `${application_id}-${days}`,
  kind: "text",
  side,
  application_id,
  text,
  author,
  created_at: daysAgo(days),
});
const noted = (
  application_id: string,
  days: number,
  kind: "accepted" | "declined" | "video",
): SampleMessage => ({
  ...said(application_id, days, kind === "video" ? "creator" : "brand", ""),
  id: `${application_id}-${kind}`,
  kind,
});

/** What is in the chats from the start. */
const talks = (): SampleMessage[] => [
  noted("a1", 1.1, "accepted"),
  said("a1", 1, "creator", "Təşəkkür edirəm, gözləyirəm"),
  noted("a2", 8.2, "accepted"),
  said("a2", 8.1, "brand", "Salam, Leyla! Cümə günü səhər çəkiliş üçün uyğundur?", "Nigar"),
  said("a2", 8, "creator", "Salam! Bəli, saat 10:00-da orada olaram"),
  noted("a2", 5, "video"),
  said("a2", 4.9, "brand", "Video çox gözəl alınıb, təşəkkür edirik! Ödənişi bu gün göndəririk", "Kənan"),
  noted("a2b", 3.2, "accepted"),
  said("a2b", 3.1, "brand", "Desertləri həftəsonu çəkə bilərsiniz?", "Nigar"),
  said("a2b", 3, "creator", "Bazar günü günorta gələ bilərəm"),
  noted("a2c", 2.2, "declined"),
  said(
    "a2c",
    2.1,
    "brand",
    "Açılış üçün Gənclikdə yaşayan kreator axtarırdıq. Digər elanlarda davam edirik",
    "Nigar",
  ),
  said("a2b", 1.2, "creator", "Stories hazırdır, sabah paylaşacağam"),
  said(
    "a2d",
    1,
    "brand",
    "Qış menyusu üçün ideyanız maraqlıdır. Hansı yeməkləri çəkmək istərdiniz?",
    "Nigar",
  ),
  said("a2d", 0.9, "creator", "Şorbalar və isti içkilər. Biri hazırlanma prosesi, digəri dadma videosu"),
];

/** What both sides see of an application's chat. */
const chatOf = (s: Scenario, id: string) => ({
  id,
  avatar_url: null,
  listing: listingsOf(s, [id])[0]!,
  closed: s.blocked.includes(id) || resultOf(s, id) === "declined",
  messages: [...applied(s, id), ...talkOf(s, id)],
});

/** Once a day at most, and only while an accepted application has no link. */
const canAskVideo = (s: Scenario, id: string) =>
  resultOf(s, id) === "accepted" &&
  !videoOf(s, id) &&
  !s.blocked.includes(id) &&
  !talkOf(s, id).some((m) => m.kind === "video_request" && m.created_at > daysAgo(1));

/** The chat of an application on the brand's side, there or still empty. */
export function brandChat(s: Scenario, id: string): ChatSummary {
  const aysel = AYSEL_APPLICATIONS.includes(id);
  const [name, instagram] = PEOPLE[aysel ? 0 : Number(id[1])]!;
  return {
    ...chatOf(s, id),
    name,
    instagram,
    reply_time: aysel ? "hour" : id === "a3" ? null : "hours",
    unread: s.brandUnread[id] ?? 0,
    can_ask_video: canAskVideo(s, id),
    other_read_at: readUntil(s, id, "brand", s.creatorUnread[id]),
  };
}

/** The latest first. */
const byLast = (a: ChatSummary, b: ChatSummary) =>
  (b.messages.at(-1)?.created_at ?? "").localeCompare(a.messages.at(-1)?.created_at ?? "");

/** An application's chat is in the list once the brand wrote or decided, or opened it to start. */
export const chatExists = (s: Scenario, id: string) => talkOf(s, id).length > 0;
export const brandChats = (s: Scenario): ChatSummary[] =>
  [...AYSEL_APPLICATIONS, "a1", ...LEYLA_APPLICATIONS, "a3"]
    .filter((id) => chatExists(s, id) || s.brandChat === id)
    .map((id) => brandChat(s, id))
    .sort(byLast);

export const creatorChats = (s: Scenario): ChatSummary[] =>
  AYSEL_APPLICATIONS.filter((id) => chatExists(s, id))
    .map((id): ChatSummary => {
      const chat = chatOf(s, id);
      return {
        ...chat,
        name: BRAND_NAME,
        instagram: INSTAGRAM.brand,
        reply_time: "hours",
        unread: s.creatorUnread[id] ?? 0,
        // The brand has answered, so it has read the application.
        other_read_at: readUntil(s, id, "creator", s.brandUnread[id]) ?? appliedAt(s, id),
        waiting: !creatorCanWrite(s, id),
        // The API leaves the sender's name out for creators (chat spec, D5).
        messages: chat.messages.map((m) => ({ ...m, author: undefined })),
      };
    })
    .sort(byLast);
