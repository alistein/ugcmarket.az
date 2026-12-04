"use client";

import { Cancel01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { BLOG_TOPICS, type BlogTopic, topicOf } from "../covers";
import { PostCover } from "./post-cover";

export type BlogCardPost = {
  id: string;
  slug: string;
  title: string;
  description: string;
  keywords: string[];
  minutes: number;
};

const card =
  "group/post block h-full overflow-hidden rounded-[1.375rem] bg-card shadow-(--shadow-raised) outline-none [transition:scale_160ms_var(--ease-out),box-shadow_200ms_ease] focus-visible:ring-4 focus-visible:ring-ring/25 active:scale-[0.98] [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-(--shadow-float)";

/** One article as a card: banner on top, then title, description, topic and reading time. */
export function PostCard({ post, className }: { post: BlogCardPost; className?: string }) {
  const t = useTranslations("seo.blog");
  return (
    <Link href={`/blog/${post.slug}`} className={cn(card, "flex flex-col", className)}>
      <PostCover id={post.id} />
      <div className="flex flex-1 flex-col p-5">
        <h2 className="text-lg font-semibold tracking-[-0.02em] text-balance">{post.title}</h2>
        <p className="mt-1.5 line-clamp-3 text-pretty text-muted-foreground">{post.description}</p>
        <p className="mt-auto pt-4 text-sm text-muted-foreground tabular-nums">
          {t(`topics.${topicOf(post.id)}`)} · {t("readingTime", { minutes: post.minutes })}
        </p>
      </div>
    </Link>
  );
}

/** The newest article, wide: banner left, text right (stacked on phones). */
function FeaturedCard({ post }: { post: BlogCardPost }) {
  const t = useTranslations("seo.blog");
  return (
    <Link href={`/blog/${post.slug}`} className={cn(card, "grid sm:grid-cols-[1.15fr_1fr]")}>
      <PostCover id={post.id} className="sm:aspect-auto sm:h-full sm:min-h-72" />
      <div className="flex flex-col justify-center p-6 sm:p-8">
        <p className="text-sm text-muted-foreground">{t(`topics.${topicOf(post.id)}`)}</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-[-0.025em] text-balance sm:text-3xl">
          {post.title}
        </h2>
        <p className="mt-3 text-pretty text-muted-foreground">{post.description}</p>
        <p className="mt-5 text-sm text-muted-foreground tabular-nums">
          {t("readingTime", { minutes: post.minutes })}
        </p>
      </div>
    </Link>
  );
}

export function PostGrid({ posts }: { posts: BlogCardPost[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((p) => (
        <li key={p.id} className="min-w-0">
          <PostCard post={p} />
        </li>
      ))}
    </ul>
  );
}

/**
 * /blog: search and topic chips over a small, fully loaded list (no /api: the articles come from
 * the page). Filters are short-lived UI state; the server HTML always has every article.
 */
export function BlogIndex({ posts }: { posts: BlogCardPost[] }) {
  const t = useTranslations("seo.blog");
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState<BlogTopic | null>(null);

  const q = query.trim().toLocaleLowerCase(locale);
  const shown = posts.filter(
    (p) =>
      (!topic || topicOf(p.id) === topic) &&
      (!q || [p.title, p.description, ...p.keywords].some((s) => s.toLocaleLowerCase(locale).includes(q))),
  );
  const filtered = !!q || !!topic;
  const [featured, ...rest] = shown;

  const chip = (on: boolean) =>
    cn(
      "inline-flex h-9 shrink-0 items-center rounded-full px-3.5 text-sm select-none",
      "[transition:scale_160ms_var(--ease-out),background-color_150ms_ease,color_150ms_ease] active:scale-[0.97]",
      "outline-none focus-visible:ring-4 focus-visible:ring-ring/25",
      on
        ? "bg-foreground text-background"
        : "bg-muted text-foreground hover:bg-[color-mix(in_oklch,var(--muted),var(--foreground)_5%)]",
    );

  return (
    <>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative block sm:w-80">
          <span className="sr-only">{t("search")}</span>
          <HugeiconsIcon
            icon={Search01Icon}
            strokeWidth={2}
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("search")}
            className="h-11 w-full rounded-full bg-muted pr-10 pl-10 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-4 focus-visible:ring-ring/25 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              aria-label={t("clear")}
              onClick={() => setQuery("")}
              className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-4 focus-visible:ring-ring/25"
            >
              <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} className="size-4" />
            </button>
          )}
        </label>
        <div
          role="radiogroup"
          aria-label={t("topicLabel")}
          className="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto overscroll-x-contain px-4 sm:mx-0 sm:px-0"
        >
          {[null, ...BLOG_TOPICS].map((o) => (
            <button
              key={o ?? "all"}
              type="button"
              role="radio"
              aria-checked={topic === o}
              onClick={() => setTopic(o)}
              className={chip(topic === o)}
            >
              {t(`topics.${o ?? "all"}`)}
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="mx-auto max-w-sm py-16 text-center">
          <p className="text-lg font-semibold tracking-[-0.02em]">{t("noResults")}</p>
          <p className="mt-1 text-pretty text-muted-foreground">{t("noResultsBody")}</p>
          <Button
            variant="outline"
            className="mt-6"
            onClick={() => {
              setQuery("");
              setTopic(null);
            }}
          >
            {t("clear")}
          </Button>
        </div>
      ) : filtered ? (
        <div className="mt-6">
          <PostGrid posts={shown} />
        </div>
      ) : (
        <>
          <div className="mt-6">
            <FeaturedCard post={featured} />
          </div>
          {rest.length > 0 && (
            <div className="mt-4">
              <PostGrid posts={rest} />
            </div>
          )}
        </>
      )}
    </>
  );
}
