import type { Locale as Language } from "@/i18n/routing";

/**
 * Per-language formatting (AGENTS.md "i18n"): numbers with a thin space, short dates ("12 dek" / "12 дек"),
 * ages ("40 dəq", "9 saat", "2 gün"), money in manat. Ported from the admin panel; English added.
 * Date helpers take the language: `const { lang } = useT(); formatDate(d, lang)`.
 */

/** Narrow no-break space: the thin space between thousands that never wraps. */
const THIN = " ";

const MONTHS: Record<Language, string[]> = {
  az: ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avq", "sen", "okt", "noy", "dek"],
  ru: ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

const UNITS: Record<Language, { now: string; min: string; hour: string; day: string; week: string }> = {
  az: { now: "indicə", min: "dəq", hour: "saat", day: "gün", week: "həftə" },
  ru: { now: "только что", min: "мин", hour: "ч", day: "дн", week: "нед" },
  en: { now: "just now", min: "min", hour: "h", day: "d", week: "wk" },
};

/** 12345 → "12 345", 2.9 → "2,9" (a decimal comma in every language, so numbers look the same). */
export function formatNumber(n: number | null | undefined, opts: { decimals?: number } = {}): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "–";
  const decimals = opts.decimals ?? (Number.isInteger(n) ? 0 : 1);
  const fixed = Math.abs(n).toFixed(decimals);
  const [int = "0", frac] = fixed.split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, THIN);
  return `${n < 0 ? "−" : ""}${grouped}${frac && Number(frac) !== 0 ? `,${frac}` : ""}`;
}

/** 0.21 → "21%". Full numbers everywhere: no "12,4K" abbreviations. */
export function formatPercent(ratio: number | null | undefined, decimals = 0): string {
  if (ratio === null || ratio === undefined || Number.isNaN(ratio)) return "–";
  return `${formatNumber(ratio * 100, { decimals })}%`;
}

/** 350 → "350 ₼". */
export function formatMoney(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return "–";
  return `${formatNumber(amount)}${THIN}₼`;
}

const toDate = (d: string | Date) => (typeof d === "string" ? new Date(d) : d);

/** "12 dek" / "12 дек"; adds the year when it is not the current one ("12 dek 2025"). */
export function formatDate(d: string | Date | null | undefined, lang: Language = "az"): string {
  if (!d) return "–";
  const date = toDate(d);
  const s = `${date.getDate()} ${MONTHS[lang][date.getMonth()]}`;
  return date.getFullYear() === new Date().getFullYear() ? s : `${s} ${date.getFullYear()}`;
}

/** "14:32". */
export function formatTime(d: string | Date | null | undefined): string {
  if (!d) return "–";
  const date = toDate(d);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/** Today → "14:32", otherwise "12 dek, 14:32". */
export function formatDateTime(d: string | Date | null | undefined, lang: Language = "az"): string {
  if (!d) return "–";
  const date = toDate(d);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return formatTime(date);
  return `${formatDate(date, lang)}, ${formatTime(date)}`;
}

/** How long ago, as a plain duration: "indicə", "40 dəq", "9 saat", "2 gün", "3 həftə" (ru: "40 мин", "9 ч"...). */
export function formatAge(
  d: string | Date | null | undefined,
  lang: Language = "az",
  now: Date = new Date(),
): string {
  if (!d) return "–";
  const mins = Math.max(0, Math.floor((now.getTime() - toDate(d).getTime()) / 60000));
  const u = UNITS[lang];
  if (mins < 1) return u.now;
  if (mins < 60) return `${mins} ${u.min}`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} ${u.hour}`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days} ${u.day}`;
  return `${Math.floor(days / 7)} ${u.week}`;
}

/** Hours since a date (for "late" colouring: waiting over 24 hours). */
export function hoursSince(d: string | Date | null | undefined, now: Date = new Date()): number {
  if (!d) return 0;
  return (now.getTime() - toDate(d).getTime()) / 3_600_000;
}
