import "server-only";
import { Resend } from "resend";
import { env } from "@/lib/env";
import { serverEnv } from "@/server/env";
import { button, type EmailLang, escapeHtml, row, shell } from "./shell";

type Copy = {
  subject: (brand: string) => string;
  body: (brand: string, inviter: string | null) => string;
  cta: string;
  note: string;
};

/** Written natively per language (ugc-copywriting): no em dash, no closing period, formal siz / вы. */
const COPY: Record<EmailLang, Copy> = {
  az: {
    subject: (b) => `${b} sizi UGCMarket komandasına dəvət edir`,
    body: (b, who) =>
      who
        ? `${who} sizi UGCMarket-də ${b} brendinin komandasına dəvət edir. Qoşulduqdan sonra elanları və müraciətləri birlikdə idarə edə biləcəksiniz`
        : `Sizi UGCMarket-də ${b} brendinin komandasına dəvət edirlər. Qoşulduqdan sonra elanları və müraciətləri birlikdə idarə edə biləcəksiniz`,
    cta: "Komandaya qoşulun",
    note: "Link 7 gün etibarlıdır. Dəvəti gözləmirdinizsə, bu məktuba əhəmiyyət verməyin",
  },
  ru: {
    subject: (b) => `${b} приглашает вас в команду на UGCMarket`,
    body: (b, who) =>
      who
        ? `${who} приглашает вас в команду бренда ${b} на UGCMarket. После этого вы сможете вместе вести объявления и отклики`
        : `Вас приглашают в команду бренда ${b} на UGCMarket. После этого вы сможете вместе вести объявления и отклики`,
    cta: "Присоединиться к команде",
    note: "Ссылка действует 7 дней. Если вы не ждали приглашения, просто не отвечайте на это письмо",
  },
  en: {
    subject: (b) => `${b} invites you to their team on UGCMarket`,
    body: (b, who) =>
      who
        ? `${who} invites you to join the ${b} team on UGCMarket. Once you join, you can manage listings and applications together`
        : `You are invited to join the ${b} team on UGCMarket. Once you join, you can manage listings and applications together`,
    cta: "Join the team",
    note: "The link works for 7 days. If you did not expect this invite, you can ignore this email",
  },
};

export const inviteUrl = (lang: EmailLang, token: string) => `${env.siteUrl}/${lang}/invite/${token}`;

/**
 * The invite e-mail (D13), in the inviter's language. Returns whether it was sent: without a Resend key
 * (local dev) the link is printed to the server log instead. Never throws: the invite row exists and the
 * owner can send it again.
 */
export async function sendTeamInvite(opts: {
  to: string;
  lang: EmailLang;
  brand: string;
  inviter: string | null;
  token: string;
}): Promise<boolean> {
  const c = COPY[opts.lang];
  const url = inviteUrl(opts.lang, opts.token);
  const body = c.body(opts.brand, opts.inviter);
  const mail = shell({
    lang: opts.lang,
    subject: c.subject(opts.brand),
    preheader: body,
    bodyHtml: [
      row(escapeHtml(body)),
      row(button(c.cta, url), 24),
      row(`<span style="font-size:13px;color:#888888;">${escapeHtml(c.note)}</span>`),
    ].join("\n"),
    bodyText: [body, "", `${c.cta}: ${url}`, "", c.note].join("\n"),
  });
  if (!serverEnv.resendApiKey) {
    if (process.env.NODE_ENV !== "production") console.info("[team invite] no RESEND_API_KEY, link:", url);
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
    if (error) console.warn("[team invite] e-mail failed", error.name);
    return !error;
  } catch (e) {
    console.warn("[team invite] e-mail failed", e instanceof Error ? e.name : "unknown");
    return false;
  }
}
