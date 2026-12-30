import "server-only";
import { env } from "@/lib/env";
import type { BrandEmailKind, BrandNotification, EmailSettingsKind } from "@/schemas";
import { type SystemTemplate, sendSystemEmail } from "./log";
import { type BuiltEmail, button, type EmailLang, escapeHtml, row, shell } from "./shell";

type Vars = { title: string; name: string; daysLeft: 1 | 3; waiting: number };
type Copy = {
  subject: (v: Vars) => string;
  body: (v: Vars) => string;
  cta: string;
  /** A small grey line under the button, when the e-mail needs one. */
  note?: string;
};

/**
 * Written natively per language (ugc-copywriting): no em dash, no closing period, formal siz / вы.
 * Contact privacy: the listing title and, at most, the creator's display name. Never contacts or messages.
 */
const COPY: Record<BrandNotification, Record<EmailLang, Copy>> = {
  new_application: {
    az: {
      subject: (v) => `Yeni müraciət: ${v.title}`,
      body: (v) =>
        `«${v.title}» elanınıza yeni müraciət gəlib. Kreatorun profilinə baxın və uyğundursa, onunla əlaqə saxlayın`,
      cta: "Müraciətlərə baxın",
    },
    ru: {
      subject: (v) => `Новый отклик: ${v.title}`,
      body: (v) =>
        `На ваше объявление «${v.title}» пришёл новый отклик. Посмотрите профиль креатора и свяжитесь с ним, если он вам подходит`,
      cta: "Посмотреть отклики",
    },
    en: {
      subject: (v) => `New application: ${v.title}`,
      body: (v) =>
        `Your listing “${v.title}” has a new application. Have a look at the creator's profile and get in touch if they are a good fit`,
      cta: "View applications",
    },
  },
  post_submitted: {
    az: {
      subject: (v) => `Yüklənən paylaşım: ${v.title}`,
      body: (v) =>
        `${v.name} «${v.title}» elanı üçün paylaşımının linkini əlavə etdi. Paylaşıma və onun rəqəmlərinə Müraciətlər bölməsində baxa bilərsiniz`,
      cta: "Paylaşıma baxın",
    },
    ru: {
      subject: (v) => `Загруженная публикация: ${v.title}`,
      body: (v) =>
        `${v.name}: добавлена ссылка на публикацию по объявлению «${v.title}». Сама публикация и её цифры доступны в разделе «Отклики»`,
      cta: "Посмотреть публикацию",
    },
    en: {
      subject: (v) => `Uploaded post: ${v.title}`,
      body: (v) =>
        `${v.name} added the link to their post for “${v.title}”. You can see the post and its numbers in Applications`,
      cta: "View the post",
    },
  },
  deadline_soon: {
    az: {
      subject: (v) => `Elanın bitməsinə ${v.daysLeft} gün qalıb: ${v.title}`,
      body: (v) =>
        v.waiting
          ? `«${v.title}» elanınızın müddəti ${v.daysLeft === 1 ? "sabah" : "3 gün sonra"} bitir. ${v.waiting} müraciət hələ cavabınızı gözləyir. Elan bitəndə cavabsız qalan müraciətlərə avtomatik imtina veriləcək və kreatorlara məktub gedəcək`
          : `«${v.title}» elanınızın müddəti ${v.daysLeft === 1 ? "sabah" : "3 gün sonra"} bitir. Bundan sonra elan lövhədə görünməyəcək və yeni müraciət qəbul etməyəcək`,
      cta: "Elana baxın",
    },
    ru: {
      subject: (v) =>
        v.daysLeft === 1
          ? `До конца объявления остался 1 день: ${v.title}`
          : `До конца объявления осталось 3 дня: ${v.title}`,
      body: (v) =>
        v.waiting
          ? `Срок вашего объявления «${v.title}» заканчивается ${v.daysLeft === 1 ? "завтра" : "через 3 дня"}. Вашего ответа ${ru(v.waiting, ["ждёт", "ждут", "ждут"])} ещё ${v.waiting} ${ru(v.waiting, ["отклик", "отклика", "откликов"])}. Когда объявление закончится, отклики без ответа будут отклонены автоматически, и креаторы получат письмо`
          : `Срок вашего объявления «${v.title}» заканчивается ${v.daysLeft === 1 ? "завтра" : "через 3 дня"}. После этого оно исчезнет с доски и перестанет принимать отклики`,
      cta: "Открыть объявление",
    },
    en: {
      subject: (v) => `${v.daysLeft} ${en(v.daysLeft, "day")} left on your listing: ${v.title}`,
      body: (v) =>
        v.waiting
          ? `Your listing “${v.title}” ends ${v.daysLeft === 1 ? "tomorrow" : "in 3 days"}. ${v.waiting} ${en(v.waiting, "application")} still ${v.waiting === 1 ? "waits" : "wait"} for your answer. Once it ends, applications without an answer are declined automatically and the creators get an email`
          : `Your listing “${v.title}” ends ${v.daysLeft === 1 ? "tomorrow" : "in 3 days"}. After that it leaves the board and stops taking applications`,
      cta: "Open the listing",
    },
  },
  team_joined: {
    az: {
      subject: (v) => `${v.name} komandaya qoşuldu`,
      body: (v) => `${v.name} dəvəti qəbul edib və artıq brendin panelində sizinlə birlikdə işləyir`,
      cta: "Komandaya baxın",
    },
    ru: {
      subject: (v) => `${v.name} теперь в команде`,
      body: (v) => `${v.name} принял(а) приглашение и теперь работает с вами в кабинете бренда`,
      cta: "Открыть команду",
    },
    en: {
      subject: (v) => `${v.name} joined your team`,
      body: (v) => `${v.name} accepted the invitation and now works with you in the brand dashboard`,
      cta: "View the team",
    },
  },
};

/** A creator or member without a name yet. */
const SOMEONE: Record<EmailLang, string> = { az: "Kreator", ru: "Креатор", en: "A creator" };
const MEMBER: Record<EmailLang, string> = { az: "Yeni üzv", ru: "Новый участник", en: "A new member" };

/** The footer link to the reader's own e-mail settings (no sign-in, spec D10). */
const SETTINGS: Record<EmailLang, string> = {
  az: "Bildiriş parametrləri",
  ru: "Настройки уведомлений",
  en: "Notification settings",
};

/** Under the last new-application e-mail a capped mode allows today (D3). */
const LAST_TODAY: Record<EmailLang, string> = {
  az: "Bu, bugünkü sonuncu məktubdur. Sabaha qədər yeni müraciətlər yalnız paneldə görünəcək",
  ru: "Это последнее письмо за сегодня. До завтра новые отклики будут видны только в кабинете",
  en: "This is today's last email. Until tomorrow, new applications show only in the dashboard",
};

export type BrandNotifyVars = {
  kind: BrandNotification;
  lang: EmailLang;
  title?: string;
  name?: string;
  campaignId?: string;
  applicationId?: string;
  /** `deadline_soon`: days to the last day of the listing (3 by default). */
  daysLeft?: 1 | 3;
  /** `deadline_soon`: applications without an answer. With any, the button opens them. */
  waiting?: number;
  /** The reader's e-mail settings token: the footer link and the one-click unsubscribe header. */
  token?: string | null;
  /** A new-application e-mail that uses the day's last slot. */
  last?: boolean;
};

export type BrandEmail = BuiltEmail & { url: string; headers: Record<string, string> };

/** Where the button goes, in the dashboard, in the reader's language. */
export function brandNotifyUrl(
  o: Pick<BrandNotifyVars, "kind" | "lang" | "campaignId" | "applicationId" | "waiting">,
) {
  const base = `${env.siteUrl}/${o.lang}/brand`;
  switch (o.kind) {
    case "new_application":
      return `${base}/applications?campaign=${o.campaignId}`;
    case "post_submitted":
      return `${base}/applications?open=${o.applicationId}`;
    case "deadline_soon":
      return o.waiting
        ? `${base}/applications?campaign=${o.campaignId}`
        : `${base}/campaigns?open=${o.campaignId}`;
    case "team_joined":
      return `${base}/team`;
  }
}

/** The page with the reader's e-mail settings, opened without signing in. */
export const emailSettingsUrl = (lang: EmailLang, token: string) =>
  `${env.siteUrl}/${lang}/email-settings/${token}`;

/** RFC 8058 one-click unsubscribe: turns off this kind of e-mail only (D13). Creators' kind too. */
export const unsubscribeUrl = (token: string, kind: EmailSettingsKind) =>
  `${env.siteUrl}/api/email-settings/${token}/unsubscribe?kind=${kind}`;

const grey = (text: string) => `<span style="font-size:13px;color:#888888;">${escapeHtml(text)}</span>`;
const link = (label: string, url: string) =>
  `<a href="${escapeHtml(url)}" style="font-size:13px;color:#888888;">${escapeHtml(label)}</a>`;

/** The settings link (last row) and the List-Unsubscribe headers, when the reader has a token. */
function footer(
  lang: EmailLang,
  kind: BrandEmailKind,
  token: string | null | undefined,
): { html: string[]; text: string[]; headers: Record<string, string> } {
  if (!token) return { html: [], text: [], headers: {} };
  const url = emailSettingsUrl(lang, token);
  return {
    html: [row(link(SETTINGS[lang], url), 0)],
    text: ["", `${SETTINGS[lang]}: ${url}`],
    headers: {
      "List-Unsubscribe": `<${unsubscribeUrl(token, kind)}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}

export function buildBrandNotification(opts: BrandNotifyVars): BrandEmail {
  const c = COPY[opts.kind][opts.lang];
  const url = brandNotifyUrl(opts);
  const vars: Vars = {
    title: opts.title ?? "",
    name: opts.name || (opts.kind === "team_joined" ? MEMBER : SOMEONE)[opts.lang],
    daysLeft: opts.daysLeft ?? 3,
    waiting: opts.waiting ?? 0,
  };
  // Creators wait for an answer: the button opens them, and says so.
  const cta = opts.kind === "deadline_soon" && opts.waiting ? COPY.new_application[opts.lang].cta : c.cta;
  const body = c.body(vars);
  const notes = [
    ...(opts.kind === "new_application" && opts.last ? [LAST_TODAY[opts.lang]] : []),
    ...(c.note ? [c.note] : []),
  ];
  const foot = footer(opts.lang, opts.kind, opts.token);
  const mail = shell({
    lang: opts.lang,
    subject: c.subject(vars),
    preheader: body,
    bodyHtml: [
      row(escapeHtml(body)),
      row(button(cta, url), 24),
      ...notes.map((n) => row(grey(n))),
      ...foot.html,
    ].join("\n"),
    bodyText: [body, "", `${cta}: ${url}`, ...notes.flatMap((n) => ["", n]), ...foot.text].join("\n"),
  });
  return { ...mail, url, headers: foot.headers };
}

// ── Daily summary (spec D5–D7) ──────────────────────────────────────────────

export type SummaryListing = { title: string | null; count: number };

/** Listings shown by name; the rest are counted in one line (D7). */
export const SUMMARY_TOP = 10;

const UNTITLED: Record<EmailLang, string> = { az: "Adsız elan", ru: "Без названия", en: "Untitled listing" };

/** Russian plural: 1 отклик, 2 отклика, 5 откликов. */
const ru = (n: number, [one, few, many]: [string, string, string]) => {
  const p = new Intl.PluralRules("ru").select(n);
  return p === "one" ? one : p === "few" ? few : many;
};
const en = (n: number, word: string) => (n === 1 ? word : `${word}s`);

/** Written natively per language: no em dash, no closing period, formal siz / вы. */
const SUMMARY = {
  az: {
    subject: (n: number) => `Bu gün ${n} yeni müraciət`,
    body: (n: number) => `Bu gün elanlarınıza ${n} yeni müraciət gəlib`,
    row: (t: string, n: number) => `«${t}»: ${n} müraciət`,
    more: (n: number) => `və daha ${n} elan`,
    cta: "Müraciətlərə baxın",
  },
  ru: {
    subject: (n: number) => `Сегодня ${n} ${ru(n, ["новый отклик", "новых отклика", "новых откликов"])}`,
    body: (n: number) =>
      `Сегодня на ваши объявления ${ru(n, ["пришёл", "пришло", "пришло"])} ${n} ${ru(n, ["новый отклик", "новых отклика", "новых откликов"])}`,
    row: (t: string, n: number) => `«${t}»: ${n} ${ru(n, ["отклик", "отклика", "откликов"])}`,
    more: (n: number) => `и ещё ${n} ${ru(n, ["объявление", "объявления", "объявлений"])}`,
    cta: "Посмотреть отклики",
  },
  en: {
    subject: (n: number) => `${n} new ${en(n, "application")} today`,
    body: (n: number) => `Your listings got ${n} new ${en(n, "application")} today`,
    row: (t: string, n: number) => `“${t}”: ${n} ${en(n, "application")}`,
    more: (n: number) => `and ${n} more ${en(n, "listing")}`,
    cta: "View applications",
  },
} satisfies Record<EmailLang, unknown>;

/** The 19:00 summary: the total, then one line per listing, most applications first. */
export function buildBrandSummary(opts: {
  lang: EmailLang;
  listings: SummaryListing[];
  token?: string | null;
}): BrandEmail {
  const c = SUMMARY[opts.lang];
  const sorted = [...opts.listings].sort((a, b) => b.count - a.count);
  const total = sorted.reduce((sum, l) => sum + l.count, 0);
  const lines = sorted.slice(0, SUMMARY_TOP).map((l) => c.row(l.title || UNTITLED[opts.lang], l.count));
  if (sorted.length > SUMMARY_TOP) lines.push(c.more(sorted.length - SUMMARY_TOP));
  const url = `${env.siteUrl}/${opts.lang}/brand/applications`;
  const body = c.body(total);
  const foot = footer(opts.lang, "daily_summary", opts.token);
  const mail = shell({
    lang: opts.lang,
    subject: c.subject(total),
    preheader: body,
    bodyHtml: [
      row(escapeHtml(body), 12),
      row(lines.map(escapeHtml).join("<br />")),
      row(button(c.cta, url), 24),
      ...foot.html,
    ].join("\n"),
    bodyText: [body, "", ...lines, "", `${c.cta}: ${url}`, ...foot.text].join("\n"),
  });
  return { ...mail, url, headers: foot.headers };
}

// ── Sending ────────────────────────────────────────────────────────────────

/** The template name each kind is logged under in the admin Emails screen (spec D11). */
const TEMPLATE: Record<BrandEmailKind, SystemTemplate> = {
  new_application: "brand-new-application",
  post_submitted: "brand-post-submitted",
  deadline_soon: "brand-deadline-soon",
  team_joined: "brand-team-joined",
  daily_summary: "brand-daily-summary",
};

/**
 * One e-mail to one person, logged for the admin panel. Returns whether Resend took it: without a Resend
 * key (local dev) the link is printed to the server log instead. Never throws.
 */
export function deliverBrandEmail(o: {
  kind: BrandEmailKind;
  to: string;
  profileId: string;
  lang: EmailLang;
  mail: BrandEmail;
}): Promise<boolean> {
  return sendSystemEmail({
    template: TEMPLATE[o.kind],
    to: o.to,
    profileId: o.profileId,
    lang: o.lang,
    mail: o.mail,
    devLink: o.mail.url,
  });
}

/** One notification to one brand member, in their language. Never throws. */
export function sendBrandNotification(
  opts: BrandNotifyVars & { to: string; profileId: string },
): Promise<boolean> {
  return deliverBrandEmail({
    kind: opts.kind,
    to: opts.to,
    profileId: opts.profileId,
    lang: opts.lang,
    mail: buildBrandNotification(opts),
  });
}
