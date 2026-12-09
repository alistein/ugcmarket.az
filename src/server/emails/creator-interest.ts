import "server-only";
import { env } from "@/lib/env";
import type { CreatorSignalKind } from "@/schemas";
import { emailSettingsUrl, unsubscribeUrl } from "./brand-notify";
import { type BuiltEmail, button, type EmailLang, escapeHtml, row, shell } from "./shell";

/**
 * Creator interest e-mails (spec "Creator interest notifications"): the batched e-mail that names the
 * brands that showed interest (D2, D5), and Monday's weekly digest (D11). Both say a brand *may* get in
 * touch, never that the creator got the job, and send them on to the next listing.
 * Written natively per language (ugc-copywriting): no em dash, no closing period, formal siz / вы.
 */

/** Strongest first: the subject and each brand's line lead with it. */
export const SIGNAL_STRENGTH: CreatorSignalKind[] = [
  "contacts_opened",
  "instagram_clicked",
  "application_opened",
  "profile_viewed",
];

export type InterestItem = { brand: string; kinds: CreatorSignalKind[]; title: string | null };

/** Russian plural: 1 бренд, 2 бренда, 5 брендов. */
export function ruPlural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

const ACTION: Record<EmailLang, Record<CreatorSignalKind, (title: string | null) => string>> = {
  az: {
    contacts_opened: () => "əlaqə məlumatlarınızı açıb",
    instagram_clicked: () => "Instagram profilinizə keçib",
    application_opened: (t) => (t ? `«${t}» elanına müraciətinizə baxıb` : "müraciətinizə baxıb"),
    profile_viewed: () => "profilinizə baxıb",
  },
  ru: {
    contacts_opened: () => "открыл ваши контакты",
    instagram_clicked: () => "перешёл в ваш Instagram",
    application_opened: (t) => (t ? `посмотрел ваш отклик на «${t}»` : "посмотрел ваш отклик"),
    profile_viewed: () => "посмотрел ваш профиль",
  },
  en: {
    contacts_opened: () => "opened your contact details",
    instagram_clicked: () => "visited your Instagram",
    application_opened: (t) => (t ? `opened your application for “${t}”` : "opened your application"),
    profile_viewed: () => "viewed your profile",
  },
};

const AND: Record<EmailLang, string> = { az: "və", ru: "и", en: "and" };

/** "a, b və c" */
function joinList(parts: string[], lang: EmailLang) {
  if (parts.length < 2) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} ${AND[lang]} ${parts.at(-1)}`;
}

/** The listing, when the line doesn't name it already. */
const LISTING_SUFFIX: Record<EmailLang, (t: string) => string> = {
  az: (t) => ` («${t}» elanı)`,
  ru: (t) => ` (объявление «${t}»)`,
  en: (t) => ` (listing “${t}”)`,
};

const byStrength = (kinds: CreatorSignalKind[]) => SIGNAL_STRENGTH.filter((k) => kinds.includes(k));

/** One brand's line: "Kapital Bank profilinizə baxıb və əlaqə məlumatlarınızı açıb («Yay» elanı)". */
export function interestLine(item: InterestItem, lang: EmailLang): string {
  const kinds = byStrength(item.kinds);
  const actions = joinList(
    kinds.map((k) => ACTION[lang][k](item.title)),
    lang,
  );
  const suffix = item.title && !kinds.includes("application_opened") ? LISTING_SUFFIX[lang](item.title) : "";
  return `${item.brand} ${actions}${suffix}`;
}

const SUBJECT_ONE: Record<EmailLang, Record<CreatorSignalKind, (b: string) => string>> = {
  az: {
    contacts_opened: (b) => `${b} əlaqə məlumatlarınızı açıb`,
    instagram_clicked: (b) => `${b} Instagram profilinizə keçib`,
    application_opened: (b) => `${b} müraciətinizə baxıb`,
    profile_viewed: (b) => `${b} profilinizə baxıb`,
  },
  ru: {
    contacts_opened: (b) => `${b} открыл ваши контакты`,
    instagram_clicked: (b) => `${b} перешёл в ваш Instagram`,
    application_opened: (b) => `${b} посмотрел ваш отклик`,
    profile_viewed: (b) => `${b} посмотрел ваш профиль`,
  },
  en: {
    contacts_opened: (b) => `${b} opened your contact details`,
    instagram_clicked: (b) => `${b} visited your Instagram`,
    application_opened: (b) => `${b} opened your application`,
    profile_viewed: (b) => `${b} viewed your profile`,
  },
};

const SUBJECT_MANY: Record<EmailLang, (b: string, n: number) => string> = {
  az: (b, n) => `${b} və daha ${n} brend sizinlə maraqlanıb`,
  ru: (b, n) => `${b} и ещё ${n} ${ruPlural(n, "бренд", "бренда", "брендов")} заинтересовались вами`,
  en: (b, n) => `${b} and ${n} more ${n === 1 ? "brand" : "brands"} are interested in you`,
};

const MAY_CONTACT: Record<EmailLang, { one: string; many: string }> = {
  az: {
    one: "Brend sizinlə Instagram və ya telefonla əlaqə saxlaya bilər",
    many: "Bu brendlər sizinlə Instagram və ya telefonla əlaqə saxlaya bilər",
  },
  ru: {
    one: "Бренд может связаться с вами в Instagram или по телефону",
    many: "Эти бренды могут связаться с вами в Instagram или по телефону",
  },
  en: {
    one: "The brand may reach you on Instagram or by phone",
    many: "These brands may reach you on Instagram or by phone",
  },
};

const KEEP_GOING: Record<EmailLang, string> = {
  az: "Müraciət etdiyiniz elan çox olduqca, seçilmə şansınız artır",
  ru: "Чем больше откликов, тем выше шанс быть выбранным",
  en: "The more listings you apply to, the better your chances",
};

const CTA: Record<EmailLang, string> = {
  az: "Sizə uyğun elanlar",
  ru: "Подходящие объявления",
  en: "Listings for you",
};

const PROFILE: Record<EmailLang, { line: (p: number) => string; link: string }> = {
  az: {
    line: (p) => `Profiliniz ${p}% doludur. Tamamlayın ki, brendlər sizi daha tez seçsin`,
    link: "Profili tamamlayın",
  },
  ru: {
    line: (p) => `Ваш профиль заполнен на ${p}%. Заполните его, чтобы бренды чаще выбирали вас`,
    link: "Заполнить профиль",
  },
  en: {
    line: (p) => `Your profile is ${p}% complete. Finish it so brands pick you more often`,
    link: "Finish your profile",
  },
};

const SETTINGS: Record<EmailLang, string> = {
  az: "Bildiriş parametrləri",
  ru: "Настройки уведомлений",
  en: "Notification settings",
};

const grey = (text: string) => `<span style="font-size:13px;color:#888888;">${escapeHtml(text)}</span>`;
const plainLink = (label: string, url: string) =>
  `<a href="${escapeHtml(url)}" style="color:#D9472B;">${escapeHtml(label)}</a>`;

/** The board, or the creator's one category page when they picked exactly one. */
export function boardUrl(lang: EmailLang, categories: string[]) {
  return categories.length === 1
    ? `${env.siteUrl}/${lang}/campaigns/category/${encodeURIComponent(categories[0]!)}`
    : `${env.siteUrl}/${lang}/campaigns`;
}

type Common = {
  lang: EmailLang;
  categories: string[];
  /** Live-network completeness; a line and a link when under 100. */
  profilePercent: number | null;
  /** The creator's settings-link token: footer link and one-click unsubscribe. */
  token: string | null;
};

export type CreatorEmail = BuiltEmail & { headers: Record<string, string>; url: string };

function profileRows(o: Common, html: string[], text: string[]) {
  if (o.profilePercent == null || o.profilePercent >= 100) return;
  const p = PROFILE[o.lang];
  const url = `${env.siteUrl}/${o.lang}/me/profile`;
  html.push(row(`${escapeHtml(p.line(o.profilePercent))}<br />${plainLink(p.link, url)}`, 24));
  text.push("", p.line(o.profilePercent), `${p.link}: ${url}`);
}

function footer(
  o: Common,
  kind: "brand_interest" | "weekly_digest",
  html: string[],
  text: string[],
): Record<string, string> {
  if (!o.token) return {};
  const settings = emailSettingsUrl(o.lang, o.token);
  html.push(
    row(`<a href="${escapeHtml(settings)}" style="font-size:13px;color:#888888;">${SETTINGS[o.lang]}</a>`, 0),
  );
  text.push("", `${SETTINGS[o.lang]}: ${settings}`);
  return {
    "List-Unsubscribe": `<${unsubscribeUrl(o.token, kind)}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

// ── The interest e-mail (D2, D5) ────────────────────────────────────────────

/** Brands sorted strongest signal first; the first one names the subject. */
export function sortItems(items: InterestItem[]) {
  const rank = (i: InterestItem) => Math.min(...i.kinds.map((k) => SIGNAL_STRENGTH.indexOf(k)));
  return [...items].sort((a, b) => rank(a) - rank(b));
}

export function buildCreatorInterest(o: Common & { items: InterestItem[] }): CreatorEmail {
  const items = sortItems(o.items);
  const first = items[0]!;
  const subject =
    items.length === 1
      ? SUBJECT_ONE[o.lang][byStrength(first.kinds)[0]!](first.brand)
      : SUBJECT_MANY[o.lang](first.brand, items.length - 1);
  const url = boardUrl(o.lang, o.categories);
  const lines = items.map((i) => interestLine(i, o.lang));
  const contacted = items.filter((i) => i.kinds.includes("contacts_opened")).length;

  const html: string[] = [row(lines.map(escapeHtml).join("<br />"), 12)];
  const text: string[] = [...lines];
  if (contacted) {
    const may = contacted === 1 ? MAY_CONTACT[o.lang].one : MAY_CONTACT[o.lang].many;
    html.push(row(escapeHtml(may), 12));
    text.push("", may);
  }
  html.push(row(escapeHtml(KEEP_GOING[o.lang]), 12), row(button(CTA[o.lang], url), 24));
  text.push("", KEEP_GOING[o.lang], "", `${CTA[o.lang]}: ${url}`);
  profileRows(o, html, text);
  const headers = footer(o, "brand_interest", html, text);

  const mail = shell({
    lang: o.lang,
    subject,
    preheader: lines[0],
    bodyHtml: html.join("\n"),
    bodyText: text.join("\n"),
  });
  return { ...mail, headers, url };
}

// ── The weekly digest (D11) ─────────────────────────────────────────────────

export type DigestListing = {
  title: string;
  url: string;
  brand: string | null;
  pay: { type: string; value: number | null; currency: string };
  daysLeft: number;
};

export type DigestVars = Common & {
  /** Brands that showed interest in the past 7 days, strongest first. */
  interest: InterestItem[];
  applications: { open: number; accepted: number; declined: number };
  listings: DigestListing[];
};

const SHOWN_BRANDS = 5;

const DIGEST: Record<
  EmailLang,
  {
    subjectInterest: (n: number) => string;
    subjectListings: (n: number) => string;
    subjectResults: string;
    interest: string;
    moreBrands: (n: number) => string;
    applications: string;
    open: (n: number) => string;
    accepted: (n: number) => string;
    declined: (n: number) => string;
    listings: string;
    daysLeft: (d: number) => string;
    barter: string;
  }
> = {
  az: {
    subjectInterest: (n) => `Bu həftə ${n} brend sizinlə maraqlanıb`,
    subjectListings: (n) => `Bu həftə sizə uyğun ${n} yeni elan var`,
    subjectResults: "Bu həftə müraciətlərinizə cavab gəlib",
    interest: "Brendlərin marağı",
    moreBrands: (n) => `və daha ${n} brend`,
    applications: "Müraciətləriniz",
    open: (n) => `Cavab gözləyir: ${n}`,
    accepted: (n) => `Seçildiniz: ${n}`,
    declined: (n) => `Başqa kreator seçilib: ${n}`,
    listings: "Sizə uyğun yeni elanlar",
    daysLeft: (d) => (d === 0 ? "Bu gün bitir" : `${d} gün qalıb`),
    barter: "Barter",
  },
  ru: {
    subjectInterest: (n) =>
      n === 1
        ? "За неделю вами заинтересовался 1 бренд"
        : `За неделю вами заинтересовались ${n} ${ruPlural(n, "бренд", "бренда", "брендов")}`,
    subjectListings: (n) =>
      `За неделю для вас ${n} ${ruPlural(n, "новое объявление", "новых объявления", "новых объявлений")}`,
    subjectResults: "За неделю пришли ответы на ваши отклики",
    interest: "Интерес брендов",
    moreBrands: (n) => `и ещё ${n} ${ruPlural(n, "бренд", "бренда", "брендов")}`,
    applications: "Ваши отклики",
    open: (n) => `Ждут ответа: ${n}`,
    accepted: (n) => `Вас выбрали: ${n}`,
    declined: (n) => `Выбрали других: ${n}`,
    listings: "Новые объявления для вас",
    daysLeft: (d) =>
      d === 0 ? "Заканчивается сегодня" : `Осталось ${d} ${ruPlural(d, "день", "дня", "дней")}`,
    barter: "Бартер",
  },
  en: {
    subjectInterest: (n) => `${n} ${n === 1 ? "brand" : "brands"} showed interest this week`,
    subjectListings: (n) => `${n} new ${n === 1 ? "listing" : "listings"} for you this week`,
    subjectResults: "Brands replied to your applications this week",
    interest: "Brand interest",
    moreBrands: (n) => `and ${n} more ${n === 1 ? "brand" : "brands"}`,
    applications: "Your applications",
    open: (n) => `Waiting for an answer: ${n}`,
    accepted: (n) => `Selected: ${n}`,
    declined: (n) => `Went with others: ${n}`,
    listings: "New listings for you",
    daysLeft: (d) => (d === 0 ? "Ends today" : `${d} ${d === 1 ? "day" : "days"} left`),
    barter: "Barter",
  },
};

const heading = (t: string) => `<strong>${escapeHtml(t)}</strong>`;

function payText(p: DigestListing["pay"], lang: EmailLang) {
  if (p.type === "money" && p.value != null) return `${Math.round(p.value)} ${p.currency}`;
  if (p.type === "barter") return DIGEST[lang].barter;
  return null;
}

/** Null when the week has nothing to say: no interest, no replies, no new listings. */
export function buildCreatorDigest(o: DigestVars): CreatorEmail | null {
  const c = DIGEST[o.lang];
  const interest = sortItems(o.interest);
  const decided = o.applications.accepted + o.applications.declined;
  if (interest.length === 0 && o.listings.length === 0 && decided === 0) return null;

  const subject = interest.length
    ? c.subjectInterest(interest.length)
    : o.listings.length
      ? c.subjectListings(o.listings.length)
      : c.subjectResults;
  const url = boardUrl(o.lang, o.categories);
  const html: string[] = [];
  const text: string[] = [];

  if (interest.length) {
    const lines = interest.slice(0, SHOWN_BRANDS).map((i) => interestLine(i, o.lang));
    if (interest.length > SHOWN_BRANDS) lines.push(c.moreBrands(interest.length - SHOWN_BRANDS));
    html.push(row(`${heading(c.interest)}<br />${lines.map(escapeHtml).join("<br />")}`));
    text.push(c.interest, ...lines, "");
  }

  const a = o.applications;
  const appLines = [
    a.accepted ? c.accepted(a.accepted) : null,
    a.declined ? c.declined(a.declined) : null,
    a.open ? c.open(a.open) : null,
  ].filter((l): l is string => !!l);
  if (appLines.length) {
    html.push(row(`${heading(c.applications)}<br />${appLines.map(escapeHtml).join("<br />")}`));
    text.push(c.applications, ...appLines, "");
  }

  if (o.listings.length) {
    const items = o.listings.map((l) => {
      const meta = [l.brand, payText(l.pay, o.lang), c.daysLeft(l.daysLeft)].filter(Boolean).join(" · ");
      return {
        html: `${plainLink(l.title, l.url)}<br />${grey(meta)}`,
        text: `${l.title}\n${meta}\n${l.url}`,
      };
    });
    html.push(row(`${heading(c.listings)}<br />${items.map((i) => i.html).join("<br />")}`));
    text.push(c.listings, ...items.map((i) => i.text), "");
  }

  html.push(row(button(CTA[o.lang], url), 24));
  text.push(`${CTA[o.lang]}: ${url}`);
  profileRows(o, html, text);
  const headers = footer(o, "weekly_digest", html, text);

  const preheader = interest.length
    ? interestLine(interest[0]!, o.lang)
    : (o.listings[0]?.title ?? appLines[0] ?? null);
  const mail = shell({
    lang: o.lang,
    subject,
    preheader,
    bodyHtml: html.join("\n"),
    bodyText: text.join("\n"),
  });
  return { ...mail, headers, url };
}
