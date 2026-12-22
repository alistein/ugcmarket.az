import "server-only";
import { env } from "@/lib/env";
import type { ChatSide } from "@/schemas/chat";
import { cleanSenderName } from "./application-result";
import { emailSettingsUrl, unsubscribeUrl } from "./brand-notify";
import { type BuiltEmail, button, type EmailLang, escapeHtml, row, shell } from "./shell";

/**
 * "You have an unread chat message" (spec "UGCMarket Chat: v1", D9): who wrote, about which listing, the
 * first 120 characters and a button to the chat. The sender is the creator for a brand, and the brand for a
 * creator: never the colleague who wrote it (D5). Never contacts (D13).
 * Written natively per language (ugc-copywriting): no em dash, no closing period, formal siz / вы.
 */

export const EXCERPT_MAX = 120;

/** One line of at most 120 characters, whole ones only (an emoji is never cut in half). */
export function excerpt(text: string, max = EXCERPT_MAX): string {
  const line = text.replace(/\s+/g, " ").trim();
  const chars = [...new Intl.Segmenter("az", { granularity: "grapheme" }).segment(line)];
  if (chars.length <= max) return line;
  return `${chars
    .slice(0, max)
    .map((c) => c.segment)
    .join("")
    .trimEnd()}…`;
}

/** The chat's page, for the side that opens it. `from=email` marks the click (PostHog `chat_email_clicked`). */
export function chatPath(side: ChatSide, lang: EmailLang, chatId: string, from?: "email"): string {
  const page = side === "brand" ? "brand/messages" : "me/messages";
  return `/${lang}/${page}?chat=${encodeURIComponent(chatId)}${from ? `&from=${from}` : ""}`;
}

type Vars = { name: string; title: string };
type Copy = { subject: (v: Vars) => string; body: (v: Vars) => string; cta: string };

const MESSAGE: Record<ChatSide, Record<EmailLang, Copy>> = {
  // To the brand: a creator wrote.
  brand: {
    az: {
      subject: (v) => `${v.name} sizə yazdı`,
      body: (v) => `${v.name} «${v.title}» elanınızla bağlı sizə mesaj yazıb`,
      cta: "Cavab yazın",
    },
    ru: {
      subject: (v) => `Новое сообщение от ${v.name}`,
      body: (v) => `У вас новое сообщение от ${v.name} по объявлению «${v.title}»`,
      cta: "Ответить",
    },
    en: {
      subject: (v) => `New message from ${v.name}`,
      body: (v) => `${v.name} sent you a message about your listing “${v.title}”`,
      cta: "Reply",
    },
  },
  // To the creator: a brand wrote.
  creator: {
    az: {
      subject: (v) => `${v.name} sizə yazdı`,
      body: (v) => `${v.name} «${v.title}» elanı ilə bağlı sizə mesaj yazıb`,
      cta: "Cavab yazın",
    },
    ru: {
      subject: (v) => `Новое сообщение от ${v.name}`,
      body: (v) => `У вас новое сообщение от ${v.name} по объявлению «${v.title}»`,
      cta: "Ответить",
    },
    en: {
      subject: (v) => `New message from ${v.name}`,
      body: (v) => `${v.name} sent you a message about the listing “${v.title}”`,
      cta: "Reply",
    },
  },
};

/** To the creator: the brand asked for the video's link (D8). There are no words of the brand's to quote. */
const VIDEO_REQUEST: Record<EmailLang, Copy> = {
  az: {
    subject: (v) => `${v.name} video linkini istəyir`,
    body: (v) =>
      `«${v.title}» elanı üçün videonu paylaşmısınızsa, linkini əlavə edin. Hələ hazır deyilsə, bunu brendə söhbətdə yazın`,
    cta: "Söhbəti açın",
  },
  ru: {
    subject: (v) => `${v.name}: пришлите ссылку на видео`,
    body: (v) =>
      `Если вы уже опубликовали видео по объявлению «${v.title}», добавьте ссылку. Если оно ещё не готово, напишите об этом бренду в чате`,
    cta: "Открыть чат",
  },
  en: {
    subject: (v) => `${v.name} is asking for your video link`,
    body: (v) =>
      `If you have posted the video for “${v.title}”, add its link. If it isn't ready yet, let the brand know in the chat`,
    cta: "Open the chat",
  },
};

const SETTINGS: Record<EmailLang, string> = {
  az: "Bildiriş parametrləri",
  ru: "Настройки уведомлений",
  en: "Notification settings",
};
const UNTITLED: Record<EmailLang, string> = { az: "Adsız elan", ru: "Без названия", en: "Untitled listing" };
const SOMEONE: Record<ChatSide, Record<EmailLang, string>> = {
  brand: { az: "Kreator", ru: "креатора", en: "a creator" },
  creator: { az: "Brend", ru: "бренда", en: "a brand" },
};

export type ChatEmailVars = {
  /** Who gets it. */
  side: ChatSide;
  lang: EmailLang;
  chatId: string;
  /** The creator's display name (to a brand) or the brand's name (to a creator). */
  sender: string;
  title: string | null;
  kind: "text" | "video_request";
  text: string;
  /** The person's e-mail settings token; null: no link and no one-click header. */
  token?: string | null;
};

export type ChatEmail = BuiltEmail & { url: string; headers: Record<string, string> };

export function buildChatMessage(o: ChatEmailVars): ChatEmail {
  const c = o.kind === "video_request" ? VIDEO_REQUEST[o.lang] : MESSAGE[o.side][o.lang];
  const vars: Vars = {
    name: cleanSenderName(o.sender) || SOMEONE[o.side][o.lang],
    title: o.title?.trim() || UNTITLED[o.lang],
  };
  const url = `${env.siteUrl}${chatPath(o.side, o.lang, o.chatId, "email")}`;
  const body = c.body(vars);
  const words = o.kind === "text" ? excerpt(o.text) : "";
  const quote = words && (o.lang === "en" ? `“${words}”` : `«${words}»`);

  const html = [row(escapeHtml(body), quote ? 12 : 20)];
  const text = [body, ""];
  if (quote) {
    html.push(row(`<strong>${escapeHtml(quote)}</strong>`));
    text.push(quote, "");
  }
  html.push(row(button(c.cta, url), 24));
  text.push(`${c.cta}: ${url}`);

  let headers: Record<string, string> = {};
  if (o.token) {
    const settings = emailSettingsUrl(o.lang, o.token);
    html.push(
      row(
        `<a href="${escapeHtml(settings)}" style="font-size:13px;color:#888888;">${SETTINGS[o.lang]}</a>`,
        0,
      ),
    );
    text.push("", `${SETTINGS[o.lang]}: ${settings}`);
    headers = {
      "List-Unsubscribe": `<${unsubscribeUrl(o.token, "chat_messages")}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    };
  }

  const mail = shell({
    lang: o.lang,
    subject: c.subject(vars),
    preheader: quote || body,
    bodyHtml: html.join("\n"),
    bodyText: text.join("\n"),
  });
  return { ...mail, url, headers };
}
