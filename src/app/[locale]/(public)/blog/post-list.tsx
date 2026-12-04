import { Link } from "@/i18n/navigation";

/** Article cards (blog index, "More articles" under a post). */
export function PostList({
  posts,
  minutesLabel,
}: {
  posts: { slug: string; title: string; description: string; minutes: number }[];
  minutesLabel: (minutes: number) => string;
}) {
  return (
    <ul className="mt-8 grid gap-3">
      {posts.map((p) => (
        <li key={p.slug}>
          <Link
            href={`/blog/${p.slug}`}
            className="group/post block rounded-[1.375rem] bg-card p-5 shadow-(--shadow-raised) outline-none [transition:scale_160ms_var(--ease-out),box-shadow_200ms_ease] focus-visible:ring-4 focus-visible:ring-ring/25 active:scale-[0.98] [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-(--shadow-float)"
          >
            <h2 className="text-lg font-semibold tracking-[-0.02em] text-balance">{p.title}</h2>
            <p className="mt-1.5 text-pretty text-muted-foreground">{p.description}</p>
            <p className="mt-3 text-sm text-muted-foreground tabular-nums">{minutesLabel(p.minutes)}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
