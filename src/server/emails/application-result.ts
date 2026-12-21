import "server-only";
import { env } from "@/lib/env";
import { type ApplicationResult, type DeclineReason, shownSelection } from "@/schemas";
import { serverEnv } from "@/server/env";
import { emailSettingsUrl, unsubscribeUrl } from "./brand-notify";
import { ruPlural } from "./creator-interest";
import { type BuiltEmail, button, type EmailLang, escapeHtml, row, shell } from "./shell";

/**
 * The e-mail a creator gets when a brand accepts or declines their application (spec "Application results
 * for creators", D1–D10). Accepted is sent in the brand's name ("{brand} via UGCMarket", D6), declined by
 * the UGCMarket team (founders, 2026-12-21); both from our address, with no Reply-To (D7): the creator writes to the brand on Instagram. Contact privacy: the brand's Instagram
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
 * Declined (founders, 2026-12-21, on their own draft): a warm letter from the UGCMarket team, not the
 * brand. It greets the creator by name, says the brand made its choice (with the real numbers when they
 * mean something, see `CountsVars`), keeps the brand's reason and note, then cheers them on toward the
 * next listing. Never about the creator's shortcomings, no "unfortunately", nothing promised for the brand.
 */
type DeclinedCopy = {
  subject: string;
  hello: (name: string | null) => string;
  done: (v: Vars) => string;
  /** `applied`, `chosen`: null when not shown. */
  counts: (applied: number | null, chosen: number | null) => string;
  note: (n: string) => string;
  styles: string;
  waiting: string;
  keep: string;
  click: string;
  cta: string;
  care: string;
  signature: string;
};

const DECLINED: Record<EmailLang, DeclinedCopy> = {
  az: {
    subject: "Seçim tamamlandı, yeni fürsətlər sizi gözləyir!",
    hello: (n) => (n ? `Salam, ${n}!` : "Salam!"),
    done: (v) => `${v.brand} tərəfindən yerləşdirilən «${v.title}» elanı üzrə seçim tamamlandı`,
    counts: (a, c) => {
      const chose = c ? `${c} digər kreatorla` : "başqa kreatorlarla";
      const decided = `brend bu dəfə ${chose} əməkdaşlığa qərar verib`;
      return a
        ? `Bu əməkdaşlığa ${a} kreator müraciət edib və ${decided}`
        : `${decided[0].toUpperCase()}${decided.slice(1)}`;
    },
    note: (n) => `Brendin sizə mesajı: «${n}»`,
    styles:
      "Hər brendin öz auditoriyası, üslubu və fərqli gözləntiləri var. Sizin yaradıcılığınız isə növbəti brendin axtardığı məhz o fərqlilik ola bilər!",
    waiting: "UGCMarket-də sizi yeni brendlər, maraqlı layihələr və fərqli əməkdaşlıq imkanları gözləyir",
    keep: "Profilinizi daim aktual saxlayın, portfolionuzu zənginləşdirin və sizə uyğun elanlara müraciət etməyə davam edin",
    click: "Bəlkə də növbəti uğurlu əməkdaşlığınız bir klik məsafəsindədir!",
    cta: "Yeni elanlara baxın",
    care: "Sizin uğurunuz bizim üçün dəyərlidir!",
    signature: "Sevgilərlə,\nUGCMarket komandası",
  },
  ru: {
    subject: "Выбор сделан, вас ждут новые возможности!",
    hello: (n) => (n ? `Здравствуйте, ${n}!` : "Здравствуйте!"),
    done: (v) => `По объявлению «${v.title}» от ${v.brand} выбор завершён`,
    counts: (a, c) => {
      const chose = c
        ? `с ${c} ${c % 10 === 1 && c % 100 !== 11 ? "другим креатором" : "другими креаторами"}`
        : "с другими креаторами";
      return a
        ? `На это сотрудничество откликнулись ${a} ${ruPlural(a, "креатор", "креатора", "креаторов")}, и в этот раз бренд решил работать ${chose}`
        : `В этот раз бренд решил работать ${chose}`;
    },
    note: (n) => `Сообщение от бренда: «${n}»`,
    styles:
      "У каждого бренда своя аудитория, свой стиль и свои ожидания. А ваше творчество может оказаться именно тем, что ищет следующий бренд!",
    waiting: "В UGCMarket вас ждут новые бренды, интересные проекты и самые разные сотрудничества",
    keep: "Обновляйте профиль, пополняйте портфолио и продолжайте откликаться на подходящие вам объявления",
    click: "Возможно, ваше следующее удачное сотрудничество всего в одном клике!",
    cta: "Смотреть новые объявления",
    care: "Ваш успех важен для нас!",
    signature: "С теплом,\nКоманда UGCMarket",
  },
  en: {
    subject: "Selection complete, new opportunities are waiting for you!",
    hello: (n) => (n ? `Hi ${n}!` : "Hi there!"),
    done: (v) => `The selection for “${v.title}” by ${v.brand} is complete`,
    counts: (a, c) => {
      const chose = c ? `${c} other ${c === 1 ? "creator" : "creators"}` : "other creators";
      return a
        ? `${a} creators applied for this collaboration, and this time the brand decided to work with ${chose}`
        : `This time the brand decided to work with ${chose}`;
    },
    note: (n) => `A message from the brand: “${n}”`,
    styles:
      "Every brand has its own audience, style and expectations. Your creativity might be exactly what the next brand is looking for!",
    waiting: "New brands, exciting projects and all kinds of collaborations are waiting for you on UGCMarket",
    keep: "Keep your profile up to date, grow your portfolio and keep applying to listings that suit you",
    click: "Your next great collaboration might be just one click away!",
    cta: "Browse new listings",
    care: "Your success matters to us!",
    signature: "Warmly,\nThe UGCMarket team",
  },
};

/**
 * The creator's first name for "Salam, {name}!": the first word of their display name when it is a
 * plain name (letters, at most 20), else no name.
 */
export function firstName(displayName: string | null | undefined): string | null {
  const word = displayName?.trim().split(/\s+/)[0] ?? "";
  return /^\p{L}[\p{L}'’-]{0,19}$/u.test(word) ? word : null;
}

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
  /** Declined: the creator's display name, for the greeting. */
  creatorName?: string | null;
  /** Declined: how many applied to the listing and how many the brand accepted, at sending time. */
  applied?: number;
  chosen?: number;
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
    subject = c.subject;
    url = `${env.siteUrl}/${o.lang}/campaigns`;
    const { applied, chosen } = shownSelection(o.applied ?? 0, o.chosen ?? 0);
    const reason = o.reason && o.reason !== "other" ? REASON_TEXT[o.reason][o.lang] : null;
    const note = o.note?.trim() ? c.note(o.note.trim()) : null;
    const brandLines = [reason, note].filter((l): l is string => !!l);
    const paragraphs = [
      [c.hello(firstName(o.creatorName))],
      [c.done(v), c.counts(applied, chosen)],
      brandLines,
      [c.styles],
      [c.waiting, c.keep],
      [c.click],
    ].filter((p) => p.length);
    for (const p of paragraphs) {
      html.push(row(p.map(escapeHtml).join("<br />")));
      text.push(...p, "");
    }
    html.push(row(button(c.cta, url), 24), row(escapeHtml(c.care)));
    text.push(`${c.cta}: ${url}`, "", c.care);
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
    preheader: o.result === "accepted" ? SELECTED[o.lang].body(v) : DECLINED[o.lang].done(v),
    bodyHtml: html.join("\n"),
    bodyText: text.join("\n"),
    // Accepted comes from the brand (D6); declined from the UGCMarket team (founders, 2026-12-21).
    ...(o.result === "accepted"
      ? { sender: { name: v.brand, logoUrl: o.brand.logo_url, signature: SIGNATURE[o.lang](v.brand) } }
      : { signature: DECLINED[o.lang].signature }),
  });
  return { ...mail, headers, url };
}
