/**
 * The money value of a barter offer, read from the brand's own words: "100 AZN", "50 manat",
 * "₼ 30", "200 manatlıq sertifikat". Only amounts with a currency count, so "2 nəfərlik",
 * "1 litr" or "20 dəqiqə" are ignored. Several amounts: the largest. None: null.
 * Used for barter cards: "+100 AZN məhsul hədiyyə" (founders, 2026-12-10).
 */
const NUMBER = String.raw`(\d{1,3}(?:[   .,]\d{3})+|\d+)(?:[.,](\d{1,2}))?`;
const AFTER = new RegExp(String.raw`${NUMBER}\s*(?:azn|manat|man\.|₼)`, "giu");
const BEFORE = new RegExp(String.raw`(?:₼|azn)\s*${NUMBER}`, "giu");

function toNumber(whole: string, cents?: string) {
  const n = Number(whole.replace(/[   .,]/g, "")) + (cents ? Number(`0.${cents}`) : 0);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function barterValue(...texts: (string | null | undefined)[]): number | null {
  let best: number | null = null;
  for (const text of texts) {
    if (!text) continue;
    for (const re of [AFTER, BEFORE])
      for (const m of text.matchAll(re)) {
        const n = toNumber(m[1], m[2]);
        if (n !== null && (best === null || n > best)) best = n;
      }
  }
  return best;
}
