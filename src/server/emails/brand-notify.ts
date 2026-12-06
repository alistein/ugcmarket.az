import "server-only";
import { Resend } from "resend";
import { env } from "@/lib/env";
import type { BrandNotification } from "@/schemas";
import { serverEnv } from "@/server/env";
import { type BuiltEmail, button, type EmailLang, escapeHtml, row, shell } from "./shell";

type Vars = { title: string; name: string };
type Copy = {
  subject: (v: Vars) => string;
  body: (v: Vars) => string;
  cta: string;
  note: string;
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
      note: "Bir elan üçün gündə ən çox bir məktub göndəririk. Bu bildirişi Parametrlər bölməsində söndürə bilərsiniz",
    },
    ru: {
      subject: (v) => `Новый отклик: ${v.title}`,
      body: (v) =>
        `На ваше объявление «${v.title}» пришёл новый отклик. Посмотрите профиль креатора и свяжитесь с ним, если он вам подходит`,
      cta: "Посмотреть отклики",
      note: "По одному объявлению мы отправляем не больше одного письма в день. Отключить это уведомление можно в разделе «Настройки»",
    },
    en: {
      subject: (v) => `New application: ${v.title}`,
      body: (v) =>
        `Your listing “${v.title}” has a new application. Have a look at the creator's profile and get in touch if they are a good fit`,
      cta: "View applications",
      note: "We send at most one email a day per listing. You can turn this notification off in Settings",
    },
  },
  post_submitted: {
    az: {
      subject: (v) => `Video hazırdır: ${v.title}`,
      body: (v) =>
        `${v.name} «${v.title}» elanı üçün paylaşdığı videonun linkini göndərib. Videoya baxın və hər şey qaydasındadırsa, təsdiqləyin`,
      cta: "Videoya baxın",
      note: "Bir elan üçün gündə ən çox bir məktub göndəririk. Bu bildirişi Parametrlər bölməsində söndürə bilərsiniz",
    },
    ru: {
      subject: (v) => `Видео готово: ${v.title}`,
      body: (v) =>
        `${v.name} прислал(а) ссылку на опубликованное видео по объявлению «${v.title}». Посмотрите его и подтвердите, если всё в порядке`,
      cta: "Посмотреть видео",
      note: "По одному объявлению мы отправляем не больше одного письма в день. Отключить это уведомление можно в разделе «Настройки»",
    },
    en: {
      subject: (v) => `Video is live: ${v.title}`,
      body: (v) =>
        `${v.name} sent the link to their published video for “${v.title}”. Have a look and confirm it if everything is right`,
      cta: "Watch the video",
      note: "We send at most one email a day per listing. You can turn this notification off in Settings",
    },
  },
  deadline_soon: {
    az: {
      subject: (v) => `Elanın bitməsinə 3 gün qalıb: ${v.title}`,
      body: (v) =>
        `«${v.title}» elanınızın müddəti 3 gün sonra bitir. Bundan sonra elan lövhədə görünməyəcək və yeni müraciət qəbul etməyəcək`,
      cta: "Elana baxın",
      note: "Bu bildirişi Parametrlər bölməsində söndürə bilərsiniz",
    },
    ru: {
      subject: (v) => `До конца объявления осталось 3 дня: ${v.title}`,
      body: (v) =>
        `Срок вашего объявления «${v.title}» заканчивается через 3 дня. После этого оно исчезнет с доски и перестанет принимать отклики`,
      cta: "Открыть объявление",
      note: "Отключить это уведомление можно в разделе «Настройки»",
    },
    en: {
      subject: (v) => `3 days left on your listing: ${v.title}`,
      body: (v) =>
        `Your listing “${v.title}” ends in 3 days. After that it leaves the board and stops taking applications`,
      cta: "Open the listing",
      note: "You can turn this notification off in Settings",
    },
  },
  team_joined: {
    az: {
      subject: (v) => `${v.name} komandaya qoşuldu`,
      body: (v) => `${v.name} dəvəti qəbul edib və artıq brendin panelində sizinlə birlikdə işləyir`,
      cta: "Komandaya baxın",
      note: "Bu bildirişi Parametrlər bölməsində söndürə bilərsiniz",
    },
    ru: {
      subject: (v) => `${v.name} теперь в команде`,
      body: (v) => `${v.name} принял(а) приглашение и теперь работает с вами в кабинете бренда`,
      cta: "Открыть команду",
      note: "Отключить это уведомление можно в разделе «Настройки»",
    },
    en: {
      subject: (v) => `${v.name} joined your team`,
      body: (v) => `${v.name} accepted the invitation and now works with you in the brand dashboard`,
      cta: "View the team",
      note: "You can turn this notification off in Settings",
    },
  },
};

/** A creator or member without a name yet. */
const SOMEONE: Record<EmailLang, string> = { az: "Kreator", ru: "Креатор", en: "A creator" };
const MEMBER: Record<EmailLang, string> = { az: "Yeni üzv", ru: "Новый участник", en: "A new member" };

export type BrandNotifyVars = {
  kind: BrandNotification;
  lang: EmailLang;
  title?: string;
  name?: string;
  campaignId?: string;
  applicationId?: string;
};

/** Where the button goes, in the dashboard, in the reader's language. */
export function brandNotifyUrl(o: Omit<BrandNotifyVars, "title" | "name">) {
  const base = `${env.siteUrl}/${o.lang}/brand`;
  switch (o.kind) {
    case "new_application":
      return `${base}/applications?campaign=${o.campaignId}`;
    case "post_submitted":
      return `${base}/applications?open=${o.applicationId}`;
    case "deadline_soon":
      return `${base}/campaigns?open=${o.campaignId}`;
    case "team_joined":
      return `${base}/team`;
  }
}

export function buildBrandNotification(opts: BrandNotifyVars): BuiltEmail & { url: string } {
  const c = COPY[opts.kind][opts.lang];
  const url = brandNotifyUrl(opts);
  const vars: Vars = {
    title: opts.title ?? "",
    name: opts.name || (opts.kind === "team_joined" ? MEMBER : SOMEONE)[opts.lang],
  };
  const body = c.body(vars);
  const mail = shell({
    lang: opts.lang,
    subject: c.subject(vars),
    preheader: body,
    bodyHtml: [
      row(escapeHtml(body)),
      row(button(c.cta, url), 24),
      row(`<span style="font-size:13px;color:#888888;">${escapeHtml(c.note)}</span>`),
    ].join("\n"),
    bodyText: [body, "", `${c.cta}: ${url}`, "", c.note].join("\n"),
  });
  return { ...mail, url };
}

/**
 * One notification to one brand member, in their language. Returns whether it was sent: without a
 * Resend key (local dev) the link is printed to the server log instead. Never throws.
 */
export async function sendBrandNotification(opts: BrandNotifyVars & { to: string }): Promise<boolean> {
  const mail = buildBrandNotification(opts);
  if (!serverEnv.resendApiKey) {
    if (process.env.NODE_ENV !== "production")
      console.info(`[brand notify] ${opts.kind}: no RESEND_API_KEY, link:`, mail.url);
    return false;
  }
  try {
    const { error } = await new Resend(serverEnv.resendApiKey).emails.send({
      from: serverEnv.emailFrom,
      to: opts.to,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    });
    if (error) console.warn(`[brand notify] ${opts.kind} e-mail failed`, error.name);
    return !error;
  } catch (e) {
    console.warn(`[brand notify] ${opts.kind} e-mail failed`, e instanceof Error ? e.name : "unknown");
    return false;
  }
}
