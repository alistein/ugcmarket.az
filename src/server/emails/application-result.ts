import "server-only";
import { env } from "@/lib/env";
import { type ApplicationResult, type DeclineReason, type ResultReason, shownSelection } from "@/schemas";
import { serverEnv } from "@/server/env";
import { emailSettingsUrl, unsubscribeUrl } from "./brand-notify";
import { ruPlural } from "./creator-interest";
import { type BuiltEmail, button, type EmailLang, escapeHtml, row, shell } from "./shell";

/**
 * The e-mail a creator gets when a brand accepts or declines their application (spec "Application results
 * for creators", D1–D10). Both come from the UGCMarket team (founders, 2026-12-21; this replaced D6, the
 * accepted one in the brand's name), with no Reply-To (D7). Contact privacy: the accepted e-mail leads
 * to the chat, or shows the brand's Instagram only, never a phone or an e-mail (founders, 2026-12-22: creators were calling brands).
 * Written natively per language (ugc-copywriting): no em dash, no closing period, formal siz / вы.
 */

type Vars = { brand: string; title: string };

/**
 * Accepted (founders, 2026-12-21, on their own draft): a warm letter from the UGCMarket team. The news,
 * the real numbers when they mean something (see `shownSelection`), then three numbered steps: contact
 * the brand (in our chat; on Instagram when the application has no chat), agree the terms directly, and
 * add the content's link once it is out. The button opens Müraciətlərim on this application.
 */
type SelectedCopy = {
  subject: string;
  hello: (name: string | null) => string;
  news: string;
  chosen: (v: Vars) => string;
  /** `applied`, `chosen`: shown only when `applied` is shown. */
  counts: (applied: number, chosen: number | null) => string;
  next: string;
  contact: string;
  instagram: string;
  /** With a chat: this step leads there instead of Instagram. */
  chat: string;
  openChat: string;
  terms: string;
  termsText: string[];
  link: string;
  linkText: string[];
  cta: string;
  wish: string;
  signature: string;
};

const SELECTED: Record<EmailLang, SelectedCopy> = {
  az: {
    subject: "Təbriklər! Brend sizi seçdi!",
    hello: (n) => (n ? `Salam, ${n}!` : "Salam!"),
    news: "Sizin üçün gözəl xəbərimiz var!",
    chosen: (v) => `${v.brand} «${v.title}» elanı üzrə əməkdaşlıq üçün sizi seçdi!`,
    counts: (a, c) =>
      c && c > 1
        ? `${a} kreator arasından seçilən ${c} nəfərdən biri də sizsiniz!`
        : `${a} kreator arasından brend məhz sizi seçdi!`,
    next: "Növbəti addımlarınız nələrdir?",
    contact: "Brendlə əlaqə saxlayın",
    instagram: "Brendə Instagram-da yazın, iş saatları ərzində sizə cavab verəcəklər",
    chat: "Brend sizi UGCMarket-dəki söhbətdə gözləyir. Suallarınızı orada yazın",
    openChat: "Söhbəti açın",
    terms: "Əməkdaşlıq şərtlərini razılaşdırın",
    termsText: [
      "Kontentin hazırlanması, paylaşım tarixi və ödəniş qaydasını brendlə birbaşa razılaşdırın. Ödənişin kontentdən əvvəl və ya sonra edilməsi qarşılıqlı razılığınızdan asılıdır",
      "Əməkdaşlıq şərtləri və öhdəliklərin icrası hər iki tərəfin məsuliyyətindədir",
    ],
    link: "Hazırladığınız kontentin linkini əlavə edin",
    linkText: [
      "Kontenti paylaşdıqdan sonra aşağıdakı düyməyə klikləyin və paylaşımın linkini əlavə edin",
      "Beləliklə, brend kontentinizin nəticələrini izləyə biləcək, statistika isə avtomatik yenilənəcək",
    ],
    cta: "Kontentin linkini əlavə edin",
    wish: "Uğurunuza çox sevinirik! Bu əməkdaşlığın sizə yeni fürsətlər qazandırmasını arzulayırıq",
    signature: "Sevgilərlə,\nUGCMarket komandası",
  },
  ru: {
    subject: "Поздравляем! Бренд выбрал вас!",
    hello: (n) => (n ? `Здравствуйте, ${n}!` : "Здравствуйте!"),
    news: "У нас для вас отличная новость!",
    chosen: (v) => `${v.brand} выбрал вас для сотрудничества по объявлению «${v.title}»!`,
    counts: (a, c) => {
      const from = `Из ${a} ${ruPlural(a, "креатора", "креаторов", "креаторов")}`;
      return c && c > 1 ? `${from} бренд выбрал ${c}, и вы среди них!` : `${from} бренд выбрал именно вас!`;
    },
    next: "Что дальше?",
    contact: "Свяжитесь с брендом",
    instagram: "Напишите бренду в Instagram, вам ответят в рабочее время",
    chat: "Бренд ждёт вас в чате на UGCMarket. Задайте свои вопросы там",
    openChat: "Открыть чат",
    terms: "Согласуйте условия сотрудничества",
    termsText: [
      "Подготовку контента, дату публикации и порядок оплаты согласуйте с брендом напрямую. Оплата до или после публикации зависит от вашей договорённости",
      "За условия сотрудничества и выполнение обязательств отвечают обе стороны",
    ],
    link: "Добавьте ссылку на ваш контент",
    linkText: [
      "Когда опубликуете контент, нажмите на кнопку ниже и добавьте ссылку на публикацию",
      "Так бренд сможет следить за результатами, а статистика будет обновляться автоматически",
    ],
    cta: "Добавить ссылку на контент",
    wish: "Мы очень рады вашему успеху! Пусть это сотрудничество откроет для вас новые возможности",
    signature: "С теплом,\nКоманда UGCMarket",
  },
  en: {
    subject: "Congratulations! A brand picked you!",
    hello: (n) => (n ? `Hi ${n}!` : "Hi there!"),
    news: "We have great news for you!",
    chosen: (v) => `${v.brand} picked you for a collaboration on “${v.title}”!`,
    counts: (a, c) =>
      c && c > 1
        ? `Out of ${a} creators, the brand picked ${c}, and you're one of them!`
        : `Out of ${a} creators, the brand picked you!`,
    next: "What are your next steps?",
    contact: "Contact the brand",
    instagram: "Message the brand on Instagram, they will reply during working hours",
    chat: "The brand is waiting for you in the UGCMarket chat. Ask your questions there",
    openChat: "Open the chat",
    terms: "Agree on the terms",
    termsText: [
      "Agree on making the content, the posting date and how you get paid directly with the brand. Whether payment comes before or after the content is up to the two of you",
      "Both sides are responsible for the terms and for keeping their commitments",
    ],
    link: "Add your content's link",
    linkText: [
      "Once your content is published, press the button below and add the post's link",
      "That way the brand can follow your content's results, and the numbers update on their own",
    ],
    cta: "Add the content link",
    wish: "We're so happy for you! We hope this collaboration opens new doors for you",
    signature: "Warmly,\nThe UGCMarket team",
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

type ExpiredCopy = { subject: string; news: (v: Vars) => string; kind: string };

/**
 * The listing ended and the brand never answered (founders, 2026-12-30). "Could not decide", not "did not
 * look": the creator may have seen that the brand opened the application.
 */
const EXPIRED: Record<EmailLang, ExpiredCopy> = {
  az: {
    subject: "Elanın müddəti başa çatdı",
    news: (v) =>
      `Təəssüf ki, ${v.brand} «${v.title}» elanının müddəti bitənə qədər müraciətinizlə bağlı qərar verə bilmədi. Buna görə müraciətinizə avtomatik imtina verildi`,
    kind: "Bu, profilinizin qiymətləndirilməsi demək deyil. Sizi yeni elanlar gözləyir",
  },
  ru: {
    subject: "Срок объявления истёк",
    news: (v) =>
      `К сожалению, бренд ${v.brand} не успел принять решение по вашему отклику до окончания срока объявления «${v.title}». Поэтому отклик был отклонён автоматически`,
    kind: "Это не оценка вашего профиля. Вас ждут новые объявления",
  },
  en: {
    subject: "The listing has ended",
    news: (v) =>
      `Unfortunately, ${v.brand} could not decide on your application before the listing “${v.title}” ended, so it was declined automatically`,
    kind: "This says nothing about your profile. New listings are waiting for you",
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
  /** The application has an open chat: step 1 leads there instead of the brand's Instagram. */
  chat?: boolean;
  reason?: ResultReason | null;
  note?: string | null;
  /** The creator's display name, for the greeting. */
  creatorName?: string | null;
  /** How many applied to the listing and how many the brand accepted, at sending time. */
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
    subject = c.subject;
    // Müraciətlərim, with this application open (the page derives it from the URL).
    url = `${env.siteUrl}/${o.lang}/me/applications${o.applicationId ? `?open=${encodeURIComponent(o.applicationId)}` : ""}`;
    const { applied, chosen } = shownSelection(o.applied ?? 0, o.chosen ?? 0);
    const intro = [c.chosen(v), applied ? c.counts(applied, chosen) : null].filter((l): l is string => !!l);
    for (const p of [[c.hello(firstName(o.creatorName))], [c.news], intro]) {
      html.push(row(p.map(escapeHtml).join("<br />")));
      text.push(...p, "");
    }
    html.push(row(`<strong>${escapeHtml(c.next)}</strong>`, 16));
    text.push(c.next, "");

    // Step 1: the chat, else the brand's Instagram, else no contact step.
    const handle = o.brand.instagram?.replace(/^@/, "").trim() || null;
    const link = (href: string, label: string) =>
      `<a href="${escapeHtml(href)}" style="font-weight:bold;color:#D9472B;text-decoration:none;">${escapeHtml(label)}</a>`;
    const steps: { title: string; lines: string[]; extra?: { html: string; text: string[] } }[] = [];
    if (o.chat && o.applicationId) {
      const chat = `${env.siteUrl}/${o.lang}/me/messages?chat=${encodeURIComponent(o.applicationId)}`;
      steps.push({
        title: c.contact,
        lines: [c.chat],
        extra: { html: link(chat, c.openChat), text: [`${c.openChat}: ${chat}`] },
      });
    } else if (handle) {
      const ig = `https://www.instagram.com/${encodeURIComponent(handle)}/`;
      steps.push({
        title: c.contact,
        lines: [c.instagram],
        extra: { html: link(ig, `@${handle}`), text: [`@${handle}`, ig] },
      });
    }
    steps.push({ title: c.terms, lines: c.termsText }, { title: c.link, lines: c.linkText });
    steps.forEach((st, i) => {
      const title = `${i + 1}. ${st.title}`;
      const body = [`<strong>${escapeHtml(title)}</strong>`, ...st.lines.map(escapeHtml)];
      if (st.extra) body.push(st.extra.html);
      html.push(row(body.join("<br />")));
      text.push(title, ...st.lines, ...(st.extra?.text ?? []), "");
    });
    html.push(row(button(c.cta, url), 24), row(escapeHtml(c.wish)));
    text.push(`${c.cta}: ${url}`, "", c.wish);
  } else {
    const c = DECLINED[o.lang];
    const expired = o.reason === "expired" ? EXPIRED[o.lang] : null;
    subject = expired?.subject ?? c.subject;
    url = `${env.siteUrl}/${o.lang}/campaigns`;
    const { applied, chosen } = shownSelection(o.applied ?? 0, o.chosen ?? 0);
    const reason =
      o.reason && o.reason !== "other" && o.reason !== "expired" ? REASON_TEXT[o.reason][o.lang] : null;
    const note = o.note?.trim() ? c.note(o.note.trim()) : null;
    const brandLines = [reason, note].filter((l): l is string => !!l);
    const hello = [c.hello(firstName(o.creatorName))];
    const paragraphs = (
      expired
        ? [hello, [expired.news(v)], [expired.kind]]
        : [
            hello,
            [c.done(v), c.counts(applied, chosen)],
            brandLines,
            [c.styles],
            [c.waiting, c.keep],
            [c.click],
          ]
    ).filter((p) => p.length);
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
    preheader:
      o.result === "accepted"
        ? SELECTED[o.lang].chosen(v)
        : o.reason === "expired"
          ? EXPIRED[o.lang].kind
          : DECLINED[o.lang].done(v),
    bodyHtml: html.join("\n"),
    bodyText: text.join("\n"),
    // Both come from the UGCMarket team now (founders, 2026-12-21), each with its own sign-off.
    signature: (o.result === "accepted" ? SELECTED : DECLINED)[o.lang].signature,
  });
  return { ...mail, headers, url };
}
