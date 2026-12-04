import "server-only";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Marked } from "marked";
import { routing, type Locale } from "@/i18n/routing";

/**
 * Blog (wiki decisions/seo D5): Markdown files in content/blog/<post-id>/<locale>.md, written
 * natively per language. Static content from the repo, read at build time; not user data, so it
 * doesn't go through /api. Each locale has its own slug; the post id ties the translations
 * together for hreflang.
 */

export type PostMeta = {
  id: string;
  locale: Locale;
  slug: string;
  title: string;
  description: string;
  keywords: string[];
  date: string;
  minutes: number;
};
export type Post = PostMeta & { html: string; faq: { q: string; a: string }[] };

const ROOT = join(process.cwd(), "content", "blog");

/** The small front matter we use: `key: value` lines and `keywords: [a, b]`. */
function parse(raw: string) {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error("blog: missing front matter");
  const meta: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  const keywords = (meta.keywords ?? "")
    .replace(/^\[|\]$/g, "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  return { meta, keywords, body: m[2].trim() };
}

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

/**
 * The FAQ section (an H2 named "FAQ" / "…suallar" / "…вопросы"): its H3 questions and the text
 * under each, for FAQPage structured data.
 */
function faqOf(body: string) {
  const sections = body.split(/^## /m);
  const faq = sections.find((s) => /^(faq|.*suallar|.*вопрос)/i.test(s.split("\n")[0]));
  if (!faq) return [];
  return faq
    .split(/^### /m)
    .slice(1)
    .map((block) => {
      const [q, ...rest] = block.split("\n");
      const a = rest
        .join(" ")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/[*_`]/g, "")
        .replace(/\s+/g, " ")
        .trim();
      return { q: q.trim(), a };
    })
    .filter((f) => f.q && f.a);
}

const marked = new Marked({ gfm: true });

function load(): Post[] {
  const posts: Post[] = [];
  for (const id of readdirSync(ROOT)) {
    for (const locale of routing.locales) {
      let raw: string;
      try {
        raw = readFileSync(join(ROOT, id, `${locale}.md`), "utf8");
      } catch {
        continue; // not written in this language yet
      }
      const { meta, keywords, body } = parse(raw);
      posts.push({
        id,
        locale,
        slug: meta.slug,
        title: meta.title,
        description: meta.description,
        keywords,
        date: meta.date,
        minutes: Math.max(1, Math.round(words(body) / 200)),
        html: marked.parse(body, { async: false }),
        faq: faqOf(body),
      });
    }
  }
  return posts.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}

let cache: Post[] | null = null;
const all = () => (cache ??= load());

const meta = (p: Post): PostMeta => ({
  id: p.id,
  locale: p.locale,
  slug: p.slug,
  title: p.title,
  description: p.description,
  keywords: p.keywords,
  date: p.date,
  minutes: p.minutes,
});

export function listPosts(locale: Locale): PostMeta[] {
  return all()
    .filter((p) => p.locale === locale)
    .map(meta);
}

export function getPost(locale: Locale, slug: string): Post | null {
  return all().find((p) => p.locale === locale && p.slug === slug) ?? null;
}

/** The same post in every language it exists in: locale → slug. */
export function translationsOf(id: string): Partial<Record<Locale, string>> {
  return Object.fromEntries(
    all()
      .filter((p) => p.id === id)
      .map((p) => [p.locale, p.slug]),
  );
}

/** Every post in every locale (sitemap). */
export function allPosts(): PostMeta[] {
  return all().map(meta);
}

/**
 * Where a slug from another language lives in this one: the language menu keeps the path, but
 * each language has its own slug. null when no post has that slug.
 */
export function translatedSlug(locale: Locale, slug: string): string | null {
  const other = all().find((p) => p.slug === slug);
  return other ? (translationsOf(other.id)[locale] ?? null) : null;
}
