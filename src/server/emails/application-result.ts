import "server-only";
import { env } from "@/lib/env";
import type { ApplicationResult, DeclineReason } from "@/schemas";
import { serverEnv } from "@/server/env";
import { emailSettingsUrl, unsubscribeUrl } from "./brand-notify";
import { type BuiltEmail, button, type EmailLang, escapeHtml, row, shell } from "./shell";

/**
 * The e-mail a creator gets when a brand accepts or declines their application (spec "Application results
 * for creators", D1–D10). Sent in the brand's name ("{brand} via UGCMarket", D6) from our address, with no
 * Reply-To (D7): the creator writes to the brand on Instagram. Contact privacy: the brand's Instagram
 * only, never a member's e-mail or phone.
 * Written natively per language (ugc-copywriting): no em dash, no closing period, formal siz / вы.
 */

type Vars = { brand: string; title: string };

/**
 * Accepted (spec "Collaboration video"): the deal is agreed on Instagram, and once the video is out its
 * link goes into Müraciətlərim. The main button opens that application; the brand's Instagram is a second,
 * plain link. Nothing is promised on the brand's behalf.
 */
const SELECTED: Record<
  EmailLang,
  {
    subject: (v: Vars) => string;
    body: (v: Vars) => string;
    talk: (instagram: boolean) => string;
    video: string;
    cta: string;
    instagram: (handle: string) => string;
  }
> = {
  az: {
    subject: (v) => `${v.brand}: «${v.title}» elanı üçün sizi seçdik`,
    body: (v) => `Təbriklər! «${v.title}» elanına müraciətiniz qəbul edildi`,
    talk: (ig) =>
      ig
        ? "Brendə Instagram-da yazın, detalları və ödənişi razılaşdırın"
        : "Detalları və ödənişi brendlə razılaşdırın",
    video: "Video paylaşılandan sonra linkini Müraciətlərim bölməsinə əlavə edin",
    cta: "Müraciətə keçin",
    instagram: (h) => `Brendin Instagram səhifəsi: @${h}`,
  },
  ru: {
    subject: (v) => `${v.brand}: мы выбрали вас для «${v.title}»`,
    body: (v) => `Поздравляем! Ваш отклик на «${v.title}» принят`,
    talk: (ig) =>
      ig
        ? "Напишите бренду в Instagram и договоритесь о деталях и оплате"
        : "Договоритесь с брендом о деталях и оплате",
    video: "Когда видео выйдет, добавьте ссылку на него в разделе «Мои отклики»",
    cta: "Открыть отклик",
    instagram: (h) => `Instagram бренда: @${h}`,
  },
  en: {
    subject: (v) => `${v.brand}: you've been selected for “${v.title}”`,
    body: (v) => `Congratulations! Your application for “${v.title}” was accepted`,
    talk: (ig) =>
      ig
        ? "Message the brand on Instagram to agree on the details and payment"
        : "Agree on the details and payment with the brand",
    video: "Once the video is published, add its link in My applications",
    cta: "Open application",
    instagram: (h) => `The brand on Instagram: @${h}`,
  },
};

/**
 * Tone (founders, 2026-12-16): warm and positive, like a telecom's customer letter. Thank first, speak about
 * the listing and never about the creator's shortcomings, no "unfortunately", end on what comes next. The
 * outcome itself stays clear, and nothing is promised on the brand's behalf.
 */
const DECLINED: Record<
  EmailLang,
  {
    subject: (v: Vars) => string;
    body: (v: Vars) => string;
    note: (n: string) => string;
    encourage: string;
    next: string;
    cta: string;
  }
> = {
  az: {
    subject: (v) => `${v.brand}: «${v.title}» elanına cavab`,
    body: (v) =>
      `«${v.title}» elanına müraciət etdiyiniz üçün təşəkkür edirik. Bu elan üzrə brend başqa kreatorlarla əməkdaşlıq edəcək`,
    note: (n) => `Brendin sizə mesajı: «${n}»`,
    encourage:
      "Hər müraciət sizi yeni bir brendə tanıdır. Belə davam edin, növbəti əməkdaşlığınız bir müraciət qədər yaxın ola bilər!",
    next: "Ürəyinizcə olan elanı seçin və yaradıcılığınızı göstərin",
    cta: "Elanlara baxın",
  },
  ru: {
    subject: (v) => `${v.brand}: ответ на отклик «${v.title}»`,
    body: (v) =>
      `Спасибо за ваш отклик на «${v.title}». Над этим объявлением бренд будет работать с другими креаторами`,
    note: (n) => `Сообщение от бренда: «${n}»`,
    encourage:
      "Каждый отклик знакомит с вами новый бренд. Продолжайте в том же духе, следующее сотрудничество может быть совсем рядом!",
    next: "Выберите объявление по душе и покажите, на что вы способны",
    cta: "Смотреть объявления",
  },
  en: {
    subject: (v) => `${v.brand}: about your application for “${v.title}”`,
    body: (v) =>
      `Thank you for applying for “${v.title}”. The brand will be working with other creators on this listing`,
    note: (n) => `A message from the brand: “${n}”`,
    encourage:
      "Every application introduces you to a new brand. Keep going, your next collaboration could be just one application away!",
    next: "Pick a listing you love and show what you can create",
    cta: "Browse listings",
  },
};

/** The reason in plain words. "other" has none: only the brand's note is shown. */
export const REASON_TEXT: Record<Exclude<DeclineReason, "other">, Record<EmailLang, string>> = {
  not_fit: {
    az: "Bu elan fərqli profilli kreatorlar üçün nəzərdə tutulub",
    ru: "Это объявление рассчитано на креаторов с другим профилем",
    en: "This listing is meant for a different creator profile",
  },
  filled: {
    az: "Bu elan üzrə bütün yerlər artıq tutulub",
    ru: "Все места по этому объявлению уже заняты",
    en: "All the spots for this listing are already taken",
  },
  price: {
    az: "Bu elanın büdcəsi fərqli qiymət üçün nəzərdə tutulub",
    ru: "Бюджет этого объявления рассчитан на другую стоимость",
    en: "This listing's budget was planned around a different price",
  },
};

const SIGNATURE: Record<EmailLang, (brand: string) => string> = {
  az: (b) => `${b}, UGCMarket vasitəsilə`,
  ru: (b) => `${b}, через UGCMarket`,
  en: (b) => `${b}, via UGCMarket`,
};

const SETTINGS: Record<EmailLang, string> = {
  az: "Bildiriş parametrləri",
  ru: "Настройки уведомлений",
  en: "Notification settings",
};

const UNTITLED: Record<EmailLang, string> = { az: "Adsız elan", ru: "Без названия", en: "Untitled listing" };

/**
 * The brand's name as it may stand in From: quotes, angle brackets, backslashes and line breaks out,
 * spaces squeezed, at most 60 characters (D6).
 */
export function cleanSenderName(name: string): string {
  const clean = name
    .replace(/["<>\\\r\n\t]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > 60 ? clean.slice(0, 60).trim() : clean;
}

/** "{brand} via UGCMarket <our address>". The address comes from EMAIL_FROM. */
export function brandFrom(brand: string, from = serverEnv.emailFrom): string {
  const address = /<([^>]+)>/.exec(from)?.[1] ?? from.trim();
  const name = cleanSenderName(brand);
  return name ? `"${name} via UGCMarket" <${address}>` : from;
}

export type ApplicationResultVars = {
  result: ApplicationResult;
  lang: EmailLang;
  brand: { name: string; logo_url: string | null; instagram: string | null };
  title: string | null;
  /** Accepted: the button opens Müraciətlərim on this application (`?open=<id>`). */
  applicationId?: string;
  reason?: DeclineReason | null;
  note?: string | null;
  /** The creator's e-mail settings token: the footer link and the one-click unsubscribe header. */
  token?: string | null;
};

export type ApplicationResultEmail = BuiltEmail & { headers: Record<string, string>; url: string };

export function buildApplicationResult(o: ApplicationResultVars): ApplicationResultEmail {
  const v: Vars = {
    brand: cleanSenderName(o.brand.name) || o.brand.name,
    title: o.title || UNTITLED[o.lang],
  };
  const html: string[] = [];
  const text: string[] = [];
  let subject: string;
  let url: string;

  if (o.result === "accepted") {
    const c = SELECTED[o.lang];
    subject = c.subject(v);
    const handle = o.brand.instagram?.replace(/^@/, "").trim();
    // Müraciətlərim, with this application open (the page derives it from the URL).
    url = `${env.siteUrl}/${o.lang}/me/applications${o.applicationId ? `?open=${encodeURIComponent(o.applicationId)}` : ""}`;
    const lines = [c.body(v), c.talk(!!handle), c.video];
    html.push(row(escapeHtml(lines[0]), 12), row(escapeHtml(lines[1]), 12), row(escapeHtml(lines[2])));
    html.push(row(button(c.cta, url), handle ? 16 : 24));
    text.push(lines[0], "", lines[1], "", lines[2], "", `${c.cta}: ${url}`);
    if (handle) {
      const ig = `https://www.instagram.com/${encodeURIComponent(handle)}/`;
      html.push(
        row(
          `<a href="${escapeHtml(ig)}" style="font-size:14px;color:#555555;">${escapeHtml(c.instagram(handle))}</a>`,
          24,
        ),
      );
      text.push("", c.instagram(handle), ig);
    }
  } else {
    const c = DECLINED[o.lang];
    subject = c.subject(v);
    const body = c.body(v);
    url = `${env.siteUrl}/${o.lang}/campaigns`;
    const reason = o.reason && o.reason !== "other" ? REASON_TEXT[o.reason][o.lang] : null;
    const note = o.note?.trim() ? c.note(o.note.trim()) : null;
    const lines = [reason, note].filter((l): l is string => !!l);
    html.push(row(escapeHtml(body), lines.length ? 12 : 20));
    if (lines.length) html.push(row(lines.map(escapeHtml).join("<br />")));
    html.push(row(escapeHtml(c.encourage), 12), row(escapeHtml(c.next), 12), row(button(c.cta, url), 24));
    text.push(
      body,
      ...(lines.length ? ["", ...lines] : []),
      "",
      c.encourage,
      "",
      c.next,
      "",
      `${c.cta}: ${url}`,
    );
  }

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
      "List-Unsubscribe": `<${unsubscribeUrl(o.token, "application_results")}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    };
  }

  const mail = shell({
    lang: o.lang,
    subject,
    preheader: o.result === "accepted" ? SELECTED[o.lang].body(v) : DECLINED[o.lang].body(v),
    bodyHtml: html.join("\n"),
    bodyText: text.join("\n"),
    sender: { name: v.brand, logoUrl: o.brand.logo_url, signature: SIGNATURE[o.lang](v.brand) },
  });
  return { ...mail, headers, url };
}
