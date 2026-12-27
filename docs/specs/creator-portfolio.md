# Creator portfolio: the page at /@handle

Status: asked for by the founders 2026-12-27 (business decisions document and Figma, page "Web Designs",
frames Portfolio v2 and Folder v2). Built. The migration was applied on 2026-12-27.

## What it is

A page a creator sends to brands instead of a media kit (Instagram bio, DMs), and their profile inside the
marketplace. It opens for anyone, signed in or not.

- `/@aysel`: who the creator is, their numbers, brands, folders and best videos.
- `/@aysel/gozellik`: one folder, a selection for one pitch, with its own link and its own numbers.

One layout for both sides. The owner gets the same page with their tools in it (add a video, a brand, a
folder; edit any of them) and "Brend kimi bax" (`?view=public`) shows exactly what a brand sees.

## Decisions

From the document and the answers of 2026-12-27:

- D1. Contacts keep today's rule: only a brand whose listing the creator applied to sees them. Other brands
  are invited to post a listing. A visitor signs up as a brand first and comes back to the page.
- D2. The link is `/@handle`. `/creator/handle` redirects (temporary redirects, `next.config.ts`).
- D3. Views come from the scraper until Meta approval. They are often missing, so every number can be
  empty. The statistics say how many videos they cover, and fall back to likes when no video has views.
- D4. No video names in the feed. The tile has views and likes; the name is in the panel a tap opens.
- D5. Phones: videos two in a row, edge to edge. The statistics are a block of tiles around the best video.
- D6. Computers: the left column stays on screen whole. On low windows it tightens (`short`, `shorter`,
  `shortest` in `globals.css`).

Defaults chosen while building, open to change:

- D7. A video's name is the start of its Instagram caption until the creator types one.
- D8. The first three topics follow the site's topic list, because that is how they are saved.
- D9. The folder link comes from its name. After a rename the old link still leads to the folder.
- D10. "Brendlər" is filled by hand, like the other folders. Existing videos start in "Ən yaxşı işlər".
- D11. Brands without a video and empty folders are visible only to the owner.
- D12. Numbers refresh weekly, as before. The page says how old they are.

## Data

`supabase/migrations/20261231130000_creator_portfolio.sql`:

- `portfolio_folders`, `portfolio_folder_items` (many to many, with the order), `portfolio_folder_slugs`
  (links from before a rename). Every creator gets the three default folders by trigger; they can be
  renamed, not deleted.
- `portfolio_brands`, `portfolio_brand_items`. Name and picture come from the brand's Instagram account.
  Brands of accepted UGCMarket collaborations are not stored: they are read from `post_submissions`.

`portfolio_items` and `portfolio_item_stats` are the videos and their numbers, unchanged. Totals are always
counted from them, never stored.

Until the migration is applied the page works without folders and brands, and their editing is hidden
(`editable: false`).

## Code

- Counting, formatting and links, without a server: `src/lib/portfolio.ts`.
- Reads and writes: `src/server/services/portfolio.ts`, `portfolio-build.ts`, `portfolio-links.ts`.
- API: `GET /api/creators/[handle]/portfolio[/folder]`; the owner's under `/api/creators/me/portfolio`.
  Every change answers with the whole portfolio.
- Screens: `src/features/portfolio`. The address is served by `src/proxy.ts` from `(public)/creator/[handle]`.
- Sample data without signing in: `/ui-kit/portfolio?page=public|owner|folder|owner-folder`, plus
  `&data=worst|few|empty`.
