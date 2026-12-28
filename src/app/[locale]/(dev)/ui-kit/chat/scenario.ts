"use client";

import { useSyncExternalStore } from "react";
import type { ChatMessage, ChatSide } from "@/features/chat/types";
import az from "../../../../../../messages/az.json";
import en from "../../../../../../messages/en.json";
import ru from "../../../../../../messages/ru.json";
import { STEPS } from "./steps";

/**
 * The walkthrough's state, shared by the guide and its two frames (or by two windows side by side):
 * it lives in localStorage, and the browser tells the other documents when one of them changes it.
 * Sample data only, nothing here is part of the feature.
 */
export type BrandView = "applicant" | "applications" | "messages" | "mail";
export type CreatorView = "applications" | "messages" | "mail" | "lock";
type Result = "accepted" | "declined";
type Unread = Partial<Record<string, number>>;
/** A message and the application whose chat it is in. */
export type SampleMessage = ChatMessage & { application_id: string };
export type Scenario = {
  step: number;
  /** Counts the jumps between steps, so a frame knows to start its page over. */
  run: number;
  brand: BrandView;
  creator: CreatorView;
  /** The open chat on each side, by its application; null shows the list on phones. */
  brandChat: string | null;
  /** The application whose chat tab is open in the applicant sheet. */
  sheetChat: string | null;
  creatorChat: string | null;
  /** Unseen messages on each side, by application. */
  brandUnread: Unread;
  creatorUnread: Unread;
  /** The applications the brand has opened. */
  opened: string[];
  /** What the walkthrough and its visitors wrote, in every chat. */
  messages: SampleMessage[];
  /** By application: the brand's decision and the video. */
  results: Partial<Record<string, Result | null>>;
  posts: Partial<Record<string, string>>;
  /** Chats closed after a report. */
  blocked: string[];
  push: "unasked" | "asking" | "on" | "off";
};

export const CREATOR_NAME = "Aysel Məmmədova";
export const LISTING = "Yeni səhər yeməyi menyusu üçün Reels";
/** A real UUID: the video form checks it. */
export const APPLICATION_ID = "00000000-0000-4000-8000-000000000001";
/** Aysel applied to three of the brand's listings: a chat for each. */
export const DESSERT_ID = "00000000-0000-4000-8000-000000000002";
export const OPENING_ID = "00000000-0000-4000-8000-000000000003";
export const AYSEL_APPLICATIONS = [APPLICATION_ID, DESSERT_ID, OPENING_ID];
export const TITLES: Record<string, string> = {
  [APPLICATION_ID]: LISTING,
  [DESSERT_ID]: "Yeni desertlər haqqında Stories",
  [OPENING_ID]: "Gənclikdəki yeni filialın açılışından Reels",
  a2b: "Yeni desertlər haqqında Stories",
  a2c: "Gənclikdəki yeni filialın açılışından Reels",
  a2d: "Qış menyusu üçün Reels",
};
/** Leyla: four listings, so four chats that are there from the start, each in another state. */
export const LEYLA_APPLICATIONS = ["a2d", "a2b", "a2c", "a2"];
/** Raise the number when the shape changes: an old saved state would not fit. */
const KEY = "ui-kit.chat.6";

const at = (daysAgo: number, time: string) => {
  const [h, m] = time.split(":").map(Number);
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(h!, m!, 0, 0);
  return d.toISOString();
};
const text = (
  side: ChatSide,
  words: string,
  created_at: string,
  author?: string,
  application_id = APPLICATION_ID,
): SampleMessage => ({
  id: `${created_at}-${side}`,
  kind: "text",
  side,
  application_id,
  text: words,
  author,
  created_at,
});
const event = (
  kind: "accepted" | "declined" | "video_request" | "video",
  created_at: string,
  application_id = APPLICATION_ID,
): SampleMessage => ({
  id: `${created_at}-${kind}`,
  kind,
  side: kind === "video" ? "creator" : "brand",
  application_id,
  text: "",
  created_at,
});

/** Goes to the creator by itself when the brand accepts (founders, 2026-12-22), in the page's language. */
const PICKED: Record<string, string> = {
  az: az.chat.acceptMessage,
  ru: ru.chat.acceptMessage,
  en: en.chat.acceptMessage,
};
const FIRST_NAMES: Record<string, string> = { a1: "Elvin", a2: "Leyla", a3: "Rəşad" };
const picked = (applicationId: string) =>
  (PICKED[document.documentElement.lang] ?? az.chat.acceptMessage)
    .replace("{name}", FIRST_NAMES[applicationId.slice(0, 2)] ?? CREATOR_NAME.split(" ")[0]!)
    .replace("{listing}", TITLES[applicationId] ?? LISTING);

/** The state at a step: everything that happened up to it. */
function atStep(step: number, run: number): Scenario {
  // The last steps happen days later, so the early messages move back to keep the dates in order.
  const first = step < 8 ? 0 : step === 8 ? 1 : 4;
  const next = Math.max(first - 1, 0);
  const s: Scenario = {
    step,
    run,
    brand: "applicant",
    creator: "applications",
    brandChat: null,
    sheetChat: null,
    creatorChat: null,
    brandUnread: { a1: 1 },
    creatorUnread: {},
    // The first step opens the first application on screen, which marks it by itself.
    opened: step === 0 ? [] : step < 6 ? [APPLICATION_ID] : AYSEL_APPLICATIONS,
    messages: [],
    results: {},
    posts: {},
    blocked: [],
    push: "unasked",
  };
  const acts: ((s: Scenario) => void)[] = [
    () => {},
    (s) => {
      s.brand = "messages";
      s.brandChat = APPLICATION_ID;
      s.creatorUnread[APPLICATION_ID] = 1;
      s.messages.push(
        text(
          "brand",
          "Salam, Aysel! Profiliniz çox xoşumuza gəldi. Şənbə günü səhər kafedə çəkiliş edə bilərsiniz?",
          at(first, "11:04"),
          "Nigar",
        ),
      );
    },
    (s) => {
      s.creator = "mail";
    },
    (s) => {
      s.creator = "messages";
      s.creatorChat = APPLICATION_ID;
      s.creatorUnread[APPLICATION_ID] = 0;
      s.messages.push(
        text(
          "creator",
          "Salam! Bəli, şənbə saat 10:00-dan sonra uyğundur. Kafedə bir Reels çəkə bilərəm",
          at(first, "11:20"),
        ),
      );
    },
    (s) => {
      s.push = "asking";
    },
    (s) => {
      s.push = "on";
      s.results[APPLICATION_ID] = "accepted";
      s.brand = "applicant";
      s.sheetChat = APPLICATION_ID;
      s.messages.push(
        event("accepted", at(first, "11:30")),
        text("brand", picked(APPLICATION_ID), at(first, "11:30"), "Nigar"),
      );
    },
    (s) => {
      s.brand = "messages";
      s.sheetChat = null;
      s.results[OPENING_ID] = "declined";
      s.creatorUnread[OPENING_ID] = 1;
      s.messages.push(
        text(
          "brand",
          "Əla! Bir Reels, 150 ₼. Ödənişi video paylaşılan gün edirik",
          at(first, "11:32"),
          "Nigar",
        ),
        text("creator", "Razıyam. Videonu bazar ertəsi paylaşaram", at(first, "11:36")),
        text(
          "brand",
          "Çox gözəl. Şənbə gəldikdə baristaya adınızı deyin, sizi gözləyəcəyik",
          at(first, "11:41"),
          "Kənan",
        ),
        event("declined", at(first, "11:58"), OPENING_ID),
        text(
          "brand",
          "Desert elanımıza da müraciət etmisiniz. Onu bu çəkilişdən sonra danışaq?",
          at(first, "12:05"),
          "Nigar",
          DESSERT_ID,
        ),
        text("creator", "Əlbəttə, mənə uyğundur", at(first, "12:10"), undefined, DESSERT_ID),
      );
    },
    (s) => {
      s.creator = "lock";
      s.creatorUnread[APPLICATION_ID] = 1;
      s.messages.push(text("brand", "Aysel, şənbə saat 11:00 sizə uyğundur?", at(first, "15:10"), "Nigar"));
    },
    (s) => {
      s.creator = "messages";
      s.creatorUnread[APPLICATION_ID] = 0;
      s.brand = "mail";
      s.brandUnread[APPLICATION_ID] = 1;
      s.messages.push(
        text("creator", "Bəli, uyğundur. Menyudan hansı yeməkləri çəkməliyəm?", at(first, "21:40")),
      );
    },
    (s) => {
      s.brand = "messages";
      s.brandUnread[APPLICATION_ID] = 0;
      s.messages.push(
        text("brand", "Pancake və avokadolu tost. Qalanı sizin zövqünüzə", at(next, "09:12"), "Nigar"),
        event("video_request", at(1, "17:30")),
      );
    },
    (s) => {
      s.posts[APPLICATION_ID] = "https://www.instagram.com/reel/demo/";
      s.messages.push(event("video", at(1, "18:05")));
    },
    () => {},
    () => {},
  ];
  acts.slice(0, step + 1).forEach((act) => act(s));
  return s;
}

const listeners = new Set<() => void>();
let raw: string | null | undefined;
let cached: Scenario | undefined;

function read(): Scenario {
  const next = localStorage.getItem(KEY);
  if (!cached || next !== raw) {
    raw = next;
    try {
      cached = next ? (JSON.parse(next) as Scenario) : atStep(0, 0);
    } catch {
      cached = atStep(0, 0);
    }
  }
  return cached;
}

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => e.key === KEY && onChange();
  listeners.add(onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** null while rendering on the server: the walkthrough only exists in the browser. */
export const useScenario = () => useSyncExternalStore<Scenario | null>(subscribe, read, () => null);

export function update(patch: Partial<Scenario> | ((s: Scenario) => Partial<Scenario>)) {
  const s = read();
  localStorage.setItem(KEY, JSON.stringify({ ...s, ...(typeof patch === "function" ? patch(s) : patch) }));
  listeners.forEach((l) => l());
}

export const goTo = (step: number) =>
  update((s) => atStep(Math.min(Math.max(step, 0), STEPS.length - 1), s.run + 1));

const now = () => new Date().toISOString();
const brandReading = (s: Scenario, id: string) =>
  s.brand === "messages" ? s.brandChat === id : s.brand !== "mail" && s.sheetChat === id;
const creatorReading = (s: Scenario, id: string) => s.creator === "messages" && s.creatorChat === id;

/** Somebody on that side opened a chat: nothing in it is unseen any more. */
export const chatOpened = (s: Scenario, side: ChatSide, id: string | null): Partial<Scenario> => {
  const key = side === "brand" ? "brandUnread" : "creatorUnread";
  return id ? { [key]: { ...s[key], [id]: 0 } } : {};
};

/** The brand opened applications: they are not new any more. */
export const openApplications = (ids: string[]) =>
  update((s) => ({ opened: [...new Set([...s.opened, ...ids])] }));

/** Something new in a chat: unseen by the other side, unless it has that chat open. */
const written = (s: Scenario, by: ChatSide, id: string, ...messages: SampleMessage[]): Partial<Scenario> => {
  const key = by === "brand" ? "creatorUnread" : "brandUnread";
  const reading = by === "brand" ? creatorReading(s, id) : brandReading(s, id);
  // Accepting always comes with a message: the two count as one.
  const count = messages.filter((m) => m.kind !== "accepted").length;
  return {
    messages: [...s.messages, ...messages],
    [key]: { ...s[key], [id]: reading ? 0 : (s[key][id] ?? 0) + count },
  };
};

export const send = (side: ChatSide, words: string, id: string) =>
  update((s) => ({
    ...written(s, side, id, text(side, words, now(), side === "brand" ? "Nigar" : undefined, id)),
    ...(side === "creator" && s.push === "unasked" && { push: "asking" }),
  }));

/** The brand's decision: the chat says it too, with the brand's note to the creator (founders, 2026-12-22). */
export const decide = (applicationId: string, result: Result | null, note = "") =>
  update((s) => {
    const before = s.messages.findLast(
      (m) => m.application_id === applicationId && (m.kind === "accepted" || m.kind === "declined"),
    );
    const time = now();
    const words = result === "accepted" ? picked(applicationId) : note.trim();
    const added =
      result && before?.kind !== result
        ? [
            event(result, time, applicationId),
            ...(words ? [text("brand", words, time, "Nigar", applicationId)] : []),
          ]
        : [];
    return {
      results: { ...s.results, [applicationId]: result },
      opened: [...new Set([...s.opened, applicationId])],
      ...(added.length > 0 && written(s, "brand", applicationId, ...added)),
    };
  });

/** The brand asks for the video link: it reaches the creator like a message. */
export const askVideo = (id: string) =>
  update((s) => written(s, "brand", id, event("video_request", now(), id)));

export const addVideo = (applicationId: string, url: string) =>
  update((s) => ({
    posts: { ...s.posts, [applicationId]: url },
    // A replaced link changes the card that is there already.
    ...(!s.posts[applicationId] &&
      written(s, "creator", applicationId, event("video", now(), applicationId))),
  }));
