# Collaboration video: Reels link after acceptance

Status: agreed by the founder 2026-12-19, in build. Flow diagram: `docs/flows/after-accept.html`.

## The flow

1. A brand accepts a creator (unchanged: `updateApplicationReview` → `applyResultChange`).
2. The creator gets the accept e-mail. New text: you were chosen; agree the details and payment with the
   brand on Instagram; when the video is out, add its link in Müraciətlərim. The main button opens
   Müraciətlərim on that application. The brand's Instagram is a second, plain link.
3. In Müraciətlərim (web and mobile) the accepted card shows the next step, the brand's Instagram and
   one main action: add the video link. One field, the Reel's link. No numbers typed by the creator.
4. The server checks the link exactly like a portfolio link (same parser, same gates, the Reel must be
   on the creator's own account or have them as collaborator), stores it as the application's post and
   adds it to the creator's portfolio. Views, likes and comments come from the existing portfolio stats
   pipeline and refresh on its schedule.
5. The creator sees the Reel and its numbers on the card and can replace the link.
6. The brand's team gets the existing "post submitted" notice and e-mail, sees the Reel with its numbers
   in the applicant sheet, and a "video" row in Gözləyənlər until someone on the team has opened it.

Out of scope now: brand stages after accept, undo window, nudges and check-ins, the Seçildi n/N counter,
withdraw, push, the admin view, a brand "confirm" button, videos that live only on the brand's account.

## Decisions (defaults the founder accepted)

- D1. One link per application. Sending again replaces it.
- D2. Instagram only (`ENABLED_NETWORKS`), via `checkPortfolioUrl`. Reels, photos and carousels, including
  Collab posts published from the brand's account with the creator credited (founder, 2026-12-22; before:
  video only). The portfolio itself takes any public post since 2026-12-28 (founder, D32 in
  `creator-portfolio.md`), but one on another account can't be sent as an application's post, not even when
  it is already in the portfolio. On a Collab post `portfolio_item_stats.owner_handle` holds the creator's
  handle, so every screen shows its numbers. Photos and carousels have no views.
- D3. The Reel is added to the portfolio automatically. If it is already there, the existing item is
  linked. The creator can remove it from the portfolio like any item; the application keeps the link and
  the last numbers (snapshot), which then stop refreshing.
- D4. No brand confirm step. `confirmed_by_brand_at` and `confirmPost` stay as they are, unused.
  A new `seen_by_brand_at` marks that the team opened the video.
- D7. The section is called «Yüklənən paylaşım» (until 2026-12-22 «Yüklənən video») on the creator's card, the brand's sheet and mobile, set
  apart from the rest of the card. Every first video link e-mails the brand's team (no per-listing daily
  cap; members' own e-mail settings still apply). Founder, 2026-12-19.
- D5. Only accepted applications can have a post (service check and RLS).
- D6. The accepted card must keep working when the listing is closed, paused or past its deadline.

## Data (new migration, written but not pushed: the founders push)

File: `supabase/migrations/20261227100000_collab_video.sql`

`post_submissions`:
- `views` becomes nullable.
- `portfolio_item_id uuid references portfolio_items on delete set null`.
- `thumbnail_url text`, `seen_by_brand_at timestamptz`, `stats_at timestamptz` (when the snapshot columns
  `views, likes, comments, posted_at, thumbnail_url` were last copied).
- unique index on `application_id`.
- RLS: creator insert and update only for their own application with `result = 'accepted'`; brand
  members may update `seen_by_brand_at` (keep the existing brand update policy working); read unchanged.

`src/types/database.ts` is updated by hand to match (types cannot be regenerated before the push).
Every read or write of a new column must fall back when the column is missing (the `missing()` pattern
in `services/applications.ts`), so the app works before the migration is applied.

## API contract (snake_case, `{ data }`)

Shared type, returned wherever a post is shown:

```ts
type ApplicationPost = {
  id: string;
  url: string;                 // stored form, https://www.instagram.com/reel/ID/
  created_at: string;
  thumbnail_url: string | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  posted_at: string | null;
  stats_at: string | null;     // when the numbers were read (portfolio fetched_at, or the snapshot)
  in_portfolio: boolean;       // the linked portfolio item still exists
  seen_by_brand_at: string | null;
};
```

Numbers come from the linked `portfolio_item_stats` when the item exists, otherwise from the snapshot
columns. One helper builds this for both lists.

- `POST /api/posts` body `{ application_id, url }` (schema `PostLinkInput` in `src/schemas/post.ts`,
  url checked with `checkPortfolioUrl`, same i18n issue keys). Creator only. Creates or replaces.
  Returns `ApplicationPost`. Errors: 403 not own or not accepted; 422 with the existing
  `errors.portfolio_share_unresolved | portfolio_not_yours | portfolio_not_found | portfolio_private |
  portfolio_not_video`. The old `PostSubmissionInput` is removed.
- `POST /api/posts/:id/seen` brand member. Sets `seen_by_brand_at` once. Returns `{ id, seen_by_brand_at }`.
- `GET /api/me/applications` (existing, `listMyApplications`): each row gains
  - `post: ApplicationPost | null` (replaces `post_submissions`),
  - `campaign` and its `brand` read so that a closed, paused or expired listing still returns title,
    brand name and logo for the creator's own applications,
  - for `result = 'accepted'` only: `campaign.brand.instagram` and the terms
    (`compensation_type, compensation_value, currency, gift_type, compensation_details, deliverables,
    requirements`; use the real column names), plus the creator's `bid_amount` (already there).
    Never phone or e-mail.
- `GET /api/brand/applications` (existing, `listBrandApplications`): `posts` items become
  `ApplicationPost` (keep the array name).

Services: `submitPost` in `services/posts.ts` reuses the portfolio add logic (extract a shared helper
from `addPortfolioItem` in `services/creators.ts`; behaviour of the portfolio editor must not change).
`removePortfolioItem` copies the item's latest numbers into a linked post before deleting.
Events: `post_submitted` (first time), `post_replaced`, `post_seen`. `notifyPostSubmitted` only on the
first submission.

## E-mail (`src/server/emails/application-result.ts`, accepted only)

Subject unchanged. Body, in az first then ru and en, written natively (ugc-copywriting skill):
chosen for «title»; write to the brand on Instagram and agree the details and payment; when the video
is published, add its link in Müraciətlərim. Main button: opens Müraciətlərim with `?open=<application_id>`.
Second link: the brand's Instagram. Remove "the brand will contact you". Declined e-mails unchanged.

## Screens

Creator, web (`src/features/applications/components/my-applications.tsx`) and mobile
(`ugcmarket-mobile/src/app/(tabs)/applications/index.tsx`):
- `?open=<id>`: that card is expanded and scrolled into view (derived from the URL, not copied to state).
- Accepted, no post: one line with the next step, a plain "write on Instagram" action with the brand's
  handle, the terms, and the main action "add the video link" (dialog on web, form sheet on mobile, one
  field, the same issue keys as the portfolio editor).
- Accepted, with post: thumbnail, link out, views, likes, comments (`tabular-nums`, a dash while there
  are no numbers), "added to your portfolio" when `in_portfolio`, "brand has seen it" when seen,
  and "change the link".
- Past-deadline listings: an applied creator still gets the contact block (web `listing-detail.tsx`,
  mobile `listing/[id].tsx`).
- `/me/posts` placeholder page: remove it if nothing links to it.

Brand (`src/features/applications/components/dashboard/*`, `features/brands/components/dashboard/home-page.tsx`):
- Applicant sheet: a "Video" panel when the application has a post (thumbnail, link, numbers, date).
  Opening it calls `POST /api/posts/:id/seen` once.
- Gözləyənlər: the video row lists posts with `seen_by_brand_at` null (not `confirmed_by_brand_at`) and
  opens the sheet at the Video panel.
- Accept dialog text: say the creator will add the video link here after publishing.

## Rules for the build

Follow `AGENTS.md` in each repo (architecture, client state, copy rules, UI kit, motion). Do not commit,
do not run `pnpm db:push` or `db:reset`. `src/server/services/social-stats.ts`, `src/server/social/image-host*`
and `supabase/migrations/20261226100000_lead_platform_stages.sql` hold someone else's uncommitted work:
do not revert or reformat them. `pnpm typecheck`, `pnpm lint`, `pnpm copy:check` and the tests must pass.
