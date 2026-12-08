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

const SELECTED: Record<
  EmailLang,
  { subject: (v: Vars) => string; body: (v: Vars) => string; instagram: string; cta: string }
> = {
  az: {
    subject: (v) => `${v.brand}: «${v.title}» elanı üçün sizi seçdik`,
    body: (v) => `«${v.title}» elanına müraciətiniz qəbul edildi. Brend sizinlə əlaqə saxlayacaq`,
    instagram: "İstəsəniz, Instagram-da ilk siz yazın",
    cta: "Instagram-da yazın",
  },
  ru: {
    subject: (v) => `${v.brand}: мы выбрали вас для «${v.title}»`,
    body: (v) => `Ваш отклик на «${v.title}» принят. Бренд свяжется с вами`,
    instagram: "Можете первыми написать ему в Instagram",
    cta: "Написать в Instagram",
  },
  en: {
    subject: (v) => `${v.brand}: you've been selected for “${v.title}”`,
    body: (v) => `Your application for “${v.title}” was accepted. The brand will get in touch`,
    instagram: "You can also message them on Instagram first",
    cta: "Message on Instagram",
  },
};

const DECLINED: Record<
  EmailLang,
  {
    subject: (v: Vars) => string;
    body: string;
    reason: (r: string) => string;
    note: (n: string) => string;
    next: string;
    cta: string;
  }
> = {
  az: {
    subject: (v) => `${v.brand}: «${v.title}» elanına cavab`,
    body: "Təəssüf ki, bu dəfə brend başqa kreatorlarla davam edir",
    reason: (r) => `Səbəb: ${r}`,
    note: (n) => `Brendin qeydi: «${n}»`,
    next: "Lövhədə sizə uyğun başqa elanlar da var",
    cta: "Elanlara baxın",
  },
  ru: {
    subject: (v) => `${v.brand}: ответ на отклик «${v.title}»`,
    body: "К сожалению, в этот раз бренд выбрал других креаторов",
    reason: (r) => `Причина: ${r}`,
    note: (n) => `Комментарий бренда: «${n}»`,
    next: "На доске есть и другие объявления для вас",
    cta: "Смотреть объявления",
  },
  en: {
    subject: (v) => `${v.brand}: about your application for “${v.title}”`,
    body: "This time the brand is going ahead with other creators",
    reason: (r) => `Reason: ${r}`,
    note: (n) => `Note from the brand: “${n}”`,
    next: "There are other listings on the board for you",
    cta: "Browse listings",
  },
};

/** The reason in plain words. "other" has none: only the brand's note is shown. */
export const REASON_TEXT: Record<Exclude<DeclineReason, "other">, Record<EmailLang, string>> = {
  not_fit: {
    az: "Bu dəfə profiliniz elanın tələblərinə uyğun gəlmədi",
    ru: "В этот раз ваш профиль не подошёл под требования объявления",
    en: "This time your profile didn't match the listing's needs",
  },
  filled: {
    az: "Elan üçün kreatorlar artıq seçilib",
    ru: "Креаторы для этого объявления уже выбраны",
    en: "The brand has already chosen its creators",
  },
  price: {
    az: "Qiymətiniz elanın büdcəsinə uyğun gəlmədi",
    ru: "Ваша цена не вписалась в бюджет объявления",
    en: "Your price didn't fit the listing's budget",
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
    const body = c.body(v);
    const handle = o.brand.instagram?.replace(/^@/, "").trim();
    url = handle
      ? `https://www.instagram.com/${encodeURIComponent(handle)}/`
      : `${env.siteUrl}/${o.lang}/me/applications`;
    html.push(row(escapeHtml(body), handle ? 12 : 20));
    text.push(body);
    if (handle) {
      html.push(row(escapeHtml(c.instagram)), row(button(c.cta, url), 24));
      text.push(c.instagram, "", `${c.cta}: ${url}`);
    }
  } else {
    const c = DECLINED[o.lang];
    subject = c.subject(v);
    url = `${env.siteUrl}/${o.lang}/campaigns`;
    const reason = o.reason && o.reason !== "other" ? c.reason(REASON_TEXT[o.reason][o.lang]) : null;
    const note = o.note?.trim() ? c.note(o.note.trim()) : null;
    const lines = [reason, note].filter((l): l is string => !!l);
    html.push(row(escapeHtml(c.body), lines.length ? 12 : 20));
    if (lines.length) html.push(row(lines.map(escapeHtml).join("<br />")));
    html.push(row(escapeHtml(c.next), 12), row(button(c.cta, url), 24));
    text.push(c.body, ...(lines.length ? ["", ...lines] : []), "", c.next, "", `${c.cta}: ${url}`);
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
    preheader: o.result === "accepted" ? SELECTED[o.lang].body(v) : DECLINED[o.lang].body,
    bodyHtml: html.join("\n"),
    bodyText: text.join("\n"),
    sender: { name: v.brand, logoUrl: o.brand.logo_url, signature: SIGNATURE[o.lang](v.brand) },
  });
  return { ...mail, headers, url };
}
