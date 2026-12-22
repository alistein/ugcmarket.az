export type TextPart = { text: string; href?: string };

const LINK = /(?:https?:\/\/|www\.)[^\s<>"'«»]+/gi;

/** Splits a message into words and links. Only http(s) and www: nothing else becomes clickable. */
export function linkify(text: string): TextPart[] {
  const parts: TextPart[] = [];
  const count = (s: string, c: string) => s.split(c).length - 1;
  let at = 0;
  for (const match of text.matchAll(LINK)) {
    let url = match[0];
    // The end of the sentence is not the link's: a closing bracket stays only with its opening one.
    for (;;) {
      const last = url.at(-1)!;
      const extra =
        /[.,;:!?…]/.test(last) || (last === ")" && count(url, ")") > count(url, "(")) || last === "]";
      if (!extra) break;
      url = url.slice(0, -1);
    }
    const href = /^www\./i.test(url) ? `https://${url}` : url;
    if (!URL.canParse(href) || !new URL(href).hostname.includes(".")) continue;
    if (match.index > at) parts.push({ text: text.slice(at, match.index) });
    parts.push({ text: url, href });
    at = match.index + url.length;
  }
  if (at < text.length) parts.push({ text: text.slice(at) });
  return parts;
}
