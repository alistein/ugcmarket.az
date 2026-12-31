# UGCMarket — Agent Rules

Brand ↔ creator marketplace for Azerbaijan (casting.az-style campaign board). MVP goal: validate demand, not build the full spec.
Product context, decisions and open questions live in the Obsidian wiki (`~/Documents/Wikis/UgcMarket`, start at `wiki/index.md`).
Key pages: `decisions/mvp-scope`, `decisions/mvp-validation-plan`, `decisions/project-structure`, `concepts/off-platform-deal-model`.

## Stack

Next.js 16 (App Router, Turbopack, Cache Components) · TypeScript · Tailwind v4 + shadcn/ui (Base UI primitives, `base-maia` style, Hugeicons) · Supabase (Postgres, Auth, Storage, RLS)
· TanStack Query · zod v4 · react-hook-form · next-intl v4 (az default, ru, en) · PostHog · Resend · Coolify (our own server).

## Architecture rules (non-negotiable)

1. **All data goes through `/api` route handlers.** Pages/components are client components that call `/api` via
   `src/lib/api-client.ts` + TanStack Query hooks in `src/features/<domain>/hooks.ts`. No Server Actions, no data fetching in Server Components.
2. **Only `src/app/api/**` and `src/server/**` may import `@/server/*`** (enforced by ESLint).
   Agreed exceptions (wiki `decisions/seo`): pages in `(public)/` may call services for `generateMetadata` (link previews,
   search) and, **for signed-out visitors only**, prefetch their body with the same service the `/api` route uses
   (`src/server/seo/prefetch.tsx`: `isSignedOut()` + `<Seeded>` under the domain's query keys, so bots get real HTML; the
   browser refetches through `/api`). Public fields only; missing/unpublished → generic title + `noindex`. The blog reads
   Markdown from `content/blog` (`src/server/blog.ts`); `sitemap.ts` reads via `src/server/seo`. Query keys a server page
   seeds live in `features/<domain>/keys.ts` (not a `"use client"` module).
3. **Route handler shape:** `handler(async (req, { params }) => { parse (zod) → requireRole() → service → ok(data) })`.
   No business logic or DB queries in `route.ts`.
4. **Services** (`src/server/services/*`) hold all business logic. Use `createUserClient()` (RLS applies) by default;
   `createPublicClient()` for public reads; `createAdminClient()` (bypasses RLS) only for admin actions and contact reveal.
   **A brand is a team** (`brand_members`, roles owner and member; wiki `decisions/brand-dashboard`). Never check
   `brands.profile_id = user.id`: use `findMembership` / `getMyBrand` / `getMyBrandAsOwner` (`services/brands.ts`) and
   `is_brand_member()` in RLS. `brands.profile_id` is only the brand's account for the admin panel (always an owner).
   People are not the brand: a person's own name is `profiles.full_name` (`services/people.ts`); the brand is deleted
   on its own (`deleteMyBrand`, owners), an account deletion removes only the person.
5. **API contract:** snake_case JSON matching DB columns. Success `{ data }`; error `{ error: { code, message, details? } }`
   with correct HTTP status. `message` is an i18n key (`errors.*`), translated on the client.
6. **Schemas** in `src/schemas/*` are shared by forms (react-hook-form + zodResolver) and API validation. Change both together.
7. **Database:** `supabase/migrations/*.sql` is the source of truth. Every table has RLS. After changes: `pnpm db:status`, then `pnpm db:push && pnpm db:types:remote` (the LIVE database on our own server, over SSH; asks for a typed yes) or `pnpm db:reset && pnpm db:types` (local).
   Contact details (Instagram/phone) live in `creator_contacts` / `brand_contacts` — never select them in public queries.
   `campaigns` has column grants: pay (`compensation_value`, `compensation_details`) is read only through `readPay`, and a new column needs `grant select (col) … to anon, authenticated` in its migration.
   Access tests: `pnpm test:rls` (local Postgres 17; GitHub runs it on every push; a failure stops the deploy). A new policy or table gets a case
   in `scripts/test-rls.sql`, also for closed listings, unapproved profiles and team members who are not owners.
8. **Analytics:** hypothesis events are fired server-side in services via `track()` (`src/server/analytics.ts`).
9. **i18n:** every user-facing string goes in `messages/az.json` first (source of truth, type-checked), then ru/en.
   Use `Link`/`useRouter` from `@/i18n/navigation`, not `next/link`/`next/navigation` (except `useParams`).
10. **Next 16 + Cache Components:** client components using `useParams`/`useSearchParams` must be inside `<Suspense>`.
    Middleware is `src/proxy.ts`. Route `params` are Promises.
11. Role guards in the UI (`RoleGate`) are UX only — real enforcement is `requireRole()` + RLS.

## Client state: TanStack Query + Next 16 (non-negotiable)

Full text and reasons: wiki `decisions/client-state-rules`; the audit behind it: `decisions/auth-state-bugs`.

- **Where state lives.** Server data (`/api`) → TanStack Query hooks in `src/features/<domain>/hooks.ts`. Values from the
  route (`?email=`, `?next=`, `?role=`, filters, ids) → the URL, derived on every render. Form input → react-hook-form,
  server data enters through `values:`. Short-lived UI → `useState`. No other client store.
- **TanStack Query is only for `/api` reads and writes.** Auth calls to Supabase may use `useMutation` for pending/error,
  but a mutation's `data`/`variables` are not state: pass what the next screen needs through the URL.
- **Never `useState(params.get(...))` or copy query data into state.** With Cache Components Next keeps up to 3 visited
  pages mounted (hidden, state intact), so a page comes back with old state and new URL params. Derive, or `key` the
  subtree by the param.
- **A change of signed-in user is a full page load.** Sign-in, code verify, sign-out, or a different user id seen by
  `AuthSync` end in `window.location.replace()` / `reload()`, never `router.push/replace`. Kept pages and Next's client
  router cache (prefetched pages and proxy redirects, about 5 min) survive `qc.clear()` and client navigation.
- **`AuthSync` compares user ids:** same user (focus, token refresh) → nothing; different user → full reload.
  No `qc.clear()` on mounted screens (it does not notify them); use a reload or `resetQueries()`.
- **No Next caching for user data.** No `use cache`, `cacheLife`, `revalidate` or React `cache()` in anything that reads
  cookies or the user. `use cache` only for anonymous public reads via `createPublicClient()`. API responses are
  `private, no-store`.
- **Query keys** come from the domain's key factory, never string literals. A response that depends on the viewer has
  the viewer (`me.id`, not role) in its key and waits for `me`.
- **Guards** (`RoleGate`, onboarding) act only on a settled `me`. Proxy redirects are hints; the router can replay them.
- **Mutations:** server returned the entity → `setQueryData`; otherwise invalidate every view it touches (mine, own,
  detail, board), no wider. If navigation follows, return/await the invalidation in `onSuccess`.

## Business decisions are tests (non-negotiable, founder 2026-12-31)

- **Test first.** A new or changed business decision starts with a test that fails, then the code that makes it pass.
  Name the decision in the test ("D34" in the feature's spec).
- **Decision tests are locked.** Files in `scripts/decision-tests.txt` are never edited, weakened, skipped or deleted to get
  a change through. Red means the change broke a decision: fix the change. Adding tests is always fine.
- **Only the founder changes a decision.** When they say so, in their own words for that decision, update the spec, the test
  and the code together, and put `Decision-change: <what they decided>` in the commit message. Not sure: ask.
- `pnpm test`, `pnpm test:ui` and `pnpm test:locked` run on every push (`.github/workflows/ui-tests.yml`). The last one fails
  when a line of a locked test was changed or removed without that commit line.
- A feature that gets decision tests adds its files to the list. So far: the creator's page.

## Copywriting (must, everywhere)

Follow the `ugc-copywriting` skill (`.agents/skills/ugc-copywriting/SKILL.md`) for every user-facing string:

- **No em dash (—)** in any language. Use a period, comma or colon. `pnpm copy:check` must pass.
- **Azerbaijani is written natively, never translated literally** from English or Russian. Formal **siz** everywhere (landing too); listings are **elan** / **объявление** / **listing** in copy (code stays `campaign`).
- **No closing period** on any text (hints, errors, toasts, labels, buttons). Sentences inside a text are still split by a period. Legal pages keep normal punctuation.

## UI kit

- `src/components/ui/*` came from shadcn but is **our UI kit now** — edit freely; it will diverge from upstream.
  Don't blindly re-run `pnpm dlx shadcn add` over an existing file (it overwrites our changes); diff first.
- Primitives are **Base UI** (`@base-ui/react`), not Radix. Check the Base UI API when composing (e.g. `render` prop, not `asChild`).
- Icons: **Hugeicons** (`@hugeicons/react` + `@hugeicons/core-free-icons`). Don't add another icon library.
  One exception: content-direction icons are **Solar** (`@solar-icons/react`, linear, imported per icon), only in
  `src/components/shared/category-icon.tsx` (founders, 2026-11-26). The artwork is CC BY 4.0: keep the credit in the landing footer.
  Second exception: the **brand dashboard** (`src/components/dashboard/*` and pages under `/brand`) uses Solar like the admin panel (founders, 2026-12-07).
- **Motion — strictly Emil Kowalski** (`emil-design-eng`, `animate` + `animate/RECIPES.md`, `review-animations` +
  `STANDARDS.md`, `choreograph`, `animation-performance`). These are the ONLY authority for animation. Do not take motion
  advice from `apple-design` or `stageshow`. Build with `animate`, then self-review with `review-animations` before merge.
  - Gate first: 100+/day or keyboard-triggered → no animation; tens/day → near-imperceptible or none; name the purpose.
  - Tokens (globals.css): `ease-out` = cubic-bezier(0.23,1,0.32,1) enter/exit/press/popovers; `ease-in-out` =
    cubic-bezier(0.77,0,0.175,1) movement on screen; `ease-(--ease-drawer)` sheets; default transition easing `ease` (colors).
  - Durations: press 160ms; popovers/selects 200ms (exit 150ms); modals 250ms; sheets 500ms; UI < 300ms otherwise.
  - Only transform/opacity (and clip-path). Never `transition-all`, never `scale(0)` (start 0.95 + opacity), never `ease-in`.
    Popovers scale from `--transform-origin`; modals stay centered. Transitions/`@starting-style`, not keyframes, for
    anything re-triggerable. Hover motion only behind `(hover: hover) and (pointer: fine)`.
    Exception: the application card in Müraciətlərim expands and collapses by height (`grid-template-rows` 0fr to 1fr,
    250ms open, 200ms close, fade only under reduced motion), so the cards below move with it (founders, 2026-12-14).
  - Tailwind v4: `scale-*`/`translate-*` set the individual `scale`/`translate` properties — transition those names.
  - Reduced motion: fades stay, movement goes (handled globally in globals.css).
- **Visual language** (`emil-design-eng`, `apple-design` for materials/type, `stageshow` for marketing visuals only):
  - Coral `--primary` is for the one main action on a screen. Exceptions: the days-left text on `ListingCard` (the pay figure is black) the follower count on `CreatorCard` (founders, 2026-12-04) and on the landing testimonial card (founders, 2026-12-09). The reached steps of an application in Müraciətlərim (dots, line, summary bars) are coral too (founders, 2026-12-14). Joy tints (`brand`, `sun`, `mint`, `sky`, `rose` — Badge
    variants and `bg-*/text-*-ink` utilities) label categories, networks and statuses — never buttons.
  - Depth via `--shadow-soft|raised|float|press`, not borders. Filled fields (`bg-muted`) with a soft coral focus ring.
  - **No tinted background boxes** for notes, statuses, hints or results (founders, 2026-11-12). Use plain text,
    `text-muted-foreground` (or `text-destructive` for problems) with a small icon. Backgrounds are for fields and controls.
    Exception: the brand's requirements text in the apply dialog sits in a `bg-muted` box, so it reads as their words (founders, 2026-12-03).
    Exception: the "applications waiting" banner on the brand's Əsas is a coral gradient promo card with white text and a white pill button (founders, 2026-12-18). The creator's "posts waiting" banner in Müraciətlərim is the same card (`PromoBanner`, founders, 2026-12-23).
  - Buttons press to `scale(0.97)`. Named avatars get a tone from the joy palette; one initial in overlapping groups.
  - Apple type: tighter tracking as size grows (`tracking-[-0.025em]` on titles), body at 0, `tabular-nums` for counts.
  - **Minimum font size is 12px** (`text-xs`) everywhere, landing and mockups included. Never `text-[10px]`/`text-[11px]`.
- **Storage photos** (avatars, logos, covers) in an `<img>` go through `thumb(url, width)` (`src/lib/image.ts`), never the
  original URL: Supabase bills the traffic (2026-12-28). `NamedAvatar` and the dashboard `Avatar` already do it.
- Class merging: `cn()` from `@/lib/utils` (re-exports shadcn's `cn` package).
- Design tokens live in `src/app/globals.css` (`:root` / `.dark` CSS variables + `@theme inline`). Change tokens, not one-off colors.
- **Showcase:** `/ui-kit` (`src/app/[locale]/(dev)/ui-kit`) renders every kit component in all variants + product patterns.
  Update it when you add or change a kit component. Dev-only; in production only with `NEXT_PUBLIC_SHOW_UI_KIT=1`.
- **Brand dashboard** (`/brand/*`, wiki `decisions/brand-dashboard`): a one-to-one copy of the admin panel's design.
  Shell and components live in `src/components/dashboard/*` (ported from `ugcmarket-admin/src/components/shared`; keep
  them in step by hand). Its look (canvas, near-flat shadows, 14px body) is scoped to `.dashboard` and
  `<html data-dashboard>` in globals.css and must not leak to public or creator pages. Light only. Buttons `size="dash"`
  (36px desktop, 44px phones). Texts under `dashboard.*` via `useT()` from `components/dashboard/i18n`. View state in the
  URL through `useUrlState` (`src/lib/use-url-state.ts`). Admin motion rules apply: nothing animates on navigation, tabs,
  sort, filter or paging. Preview without signing in: `/ui-kit/dashboard` (dev only).
- **Creator portfolio** (`/@handle`, spec `docs/specs/creator-portfolio.md`): one page for the public and for the owner
  (`src/features/portfolio`). The left column must fit the window whole on computers: check it at 1366×640 after adding
  anything to it (`short`, `shorter`, `shortest` variants). Preview without signing in: `/ui-kit/portfolio` (dev only).
  **Empty sections are placeholders for the creator only** (founder, 2026-12-31): "Əməkdaşlıq etdiyi brendlər" and
  "Əməkdaşlıqlar" always show on the owner's page, with a "+" while empty, and never show empty in the public view
  (brands, visitors, "Brend kimi bax"). These rules live in `src/lib/portfolio-folders.ts`, not in components; a change
  there needs a test case.
  It is also the creator's home: `/me` only redirects there. Link to it with `myPagePath(handle)`, never `/me`.
- Product-level components (e.g. `CampaignCard`, `CreatorBadge`) go in `src/features/<domain>/components`; shared composites in `src/components/shared`.

## Folder map

```
src/app/[locale]/(marketing|auth|public|creator|brand)/  pages (client); the admin is a separate app (ugcmarket-admin)
src/app/api/                                                   route handlers
src/features/<domain>/{hooks.ts,components/}                   UI by domain
src/components/{ui,shared}/                                    shadcn primitives, shared UI
src/components/dashboard/                                      brand dashboard shell + components (admin panel port)
src/server/{services,db,auth,http}/                            server-only
src/schemas/  src/lib/  src/i18n/  src/types/  messages/  supabase/
```

## Skills (installed in .agents/skills, symlinked to .claude/skills)

- Building product UI → `emil-design-eng`; any motion → `animate` / `choreograph`; gestures/sheets → `gestures`, `apple-design`.
- Mobile feel (most users are on phones) → `mobile-native`.
- Before merging UI → `break-ui` (long Azerbaijani/Russian strings, empty states) and `review-animations`.
- Landing page / marketing visuals (faux product UI, animated demos) → `stageshow`. Not for real app screens.
- Any user-facing copy (az/ru/en) → `ugc-copywriting` (mandatory).
- Toasts → `ask-sonner`. Library choice → `pick-ui-library` (explicit). UI variants → `prototype` (explicit).

## Commands (pnpm only — never npm/npx/yarn)

`pnpm dev` · `pnpm build` · `pnpm lint` · `pnpm typecheck` · `pnpm format`
`pnpm db:status` · `pnpm db:push` · `pnpm db:types:remote` · `pnpm db:start` · `pnpm db:reset` · `pnpm db:types` · `pnpm skills:update`
Add deps: `pnpm add <pkg>` / `pnpm add -D <pkg>`. One-off CLIs: `pnpm dlx <cli>` (e.g. `pnpm dlx shadcn@latest add <component>`).
Local CLIs: `pnpm exec <bin>` (e.g. `pnpm exec supabase`). Commit `pnpm-lock.yaml`; never create `package-lock.json`.
New dependency with an install script → decide it in `pnpm-workspace.yaml` → `allowBuilds` (true only if it needs it).

## Social numbers (src/server/social)

Followers / views / likes are checked by pluggable providers (`SocialStatsProvider`), tried in registry order per
network: official APIs first (Instagram Business Discovery, YouTube Data API), third-party scraping (Apify) only as a
temporary fallback until Meta/TikTok review. Results go to `creator_social_stats` (service role only); UI prefers them
over self-reported numbers when the handle matches. Priority: Instagram, then TikTok, then YouTube.
**Live networks:** `ENABLED_NETWORKS` in `src/schemas/taxonomy.ts` (Instagram only for now). Forms, validation, screens and
providers all read it; launching TikTok/YouTube = add it there (+ `ENABLED_PRICE_FORMATS`).

## SEO (wiki `decisions/seo`)

Public pages: landing, `/campaigns` (+ `/campaigns/category/<c>`, `/campaigns/city/<c>`), listings, `/brands/<slug>`, `/blog`.
Each sets `alternates(locale, path)` from `src/lib/seo.ts` and JSON-LD via `<JsonLd>`. **Creator pages are `noindex` and never
in the sitemap** (scraping, founders 2026-12-04). Their address is `/@handle` and `/@handle/<folder>` (`portfolioPath()` in
`src/lib/portfolio.ts`; `src/proxy.ts` serves them from `(public)/creator/[handle]`, `/creator/<handle>` redirects). Never
link to `/creator/`. New public page → add it to `src/app/sitemap.ts`. Listings going live or
off the board are sent to IndexNow (`src/server/seo/indexnow.ts`, plus the daily cron). Blog articles pushed to main are sent to
IndexNow and the sitemap resubmitted to Google Search Console by `.github/workflows/blog-indexing.yml` (`scripts/submit-blog.mjs`;
Google needs the `GSC_SERVICE_ACCOUNT_JSON` repo secret). New article: add its banner in `src/features/blog/covers.ts`. Blog articles: `content/blog/<id>/<locale>.md`,
written natively per language, same copy rules (no em dash; body sentences keep their period).

## Scope guard (MVP)

Not building yet: catalog/search, saved lists, compare, payments, ratings, disputes, AI assistant.
Ask before adding anything from that list.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
