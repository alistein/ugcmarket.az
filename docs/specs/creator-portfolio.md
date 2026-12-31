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
- D5. Phones: videos two in a row, edge to edge.
- D6. Computers: the left column stays on screen whole. On low windows it tightens (`short`, `shorter`,
  `shortest` in `globals.css`).

From the founders' look at the built page, 2026-12-28:

- D13. No Instagram button on the profile. A video's panel still has "Instagram-da aç".
- D14. The page's link is one light pill with a copy icon. The statistics on computers are a plain list,
  a line each, without a box.
- D15. "+N" opens a small window with every topic the creator chose.
- D16. The creator's photo is a circle. Brand logos stay rounded squares.
- D17. On the profile a brand or a visitor sees "Əlaqə saxla" alone, without share. The owner keeps share, and
  sees the contact button too when looking as a brand; there it only explains itself.
- D18. Phones: the statistics are the same numbers as on computers, in one small line. Two louder versions
  (the best video's picture with bars, then four big tiles) were dropped.
- D19. Phones: a folder page starts with the creator and "Əlaqə saxla", then the folder.
- D20. A folder page has no brand counts: brands belong to the whole portfolio. A video's panel still says
  which brand it was made for.
- D21. "Çəkiliş və şərtlər" is not on the owner's own page (it is edited in `/me/profile`). Brands, visitors
  and "Brend kimi bax" have it.
- D22. Phones: the creator's bottom bar is one glass capsule like the iOS tab bar (Elanlar, Müraciət, Profil),
  on every creator page. The current tab has a grey pill and a filled icon, and Profil is current on the
  creator's own portfolio and folders too.
- D23. "Hamısı" (until D33 "Bütün videolar") is always the first folder, for the creator and for brands, at
  `/@aysel/butun-videolar`. Every video is in it by itself, newest first. It is made in code
  (`autoFolders`), not in the database, so it can't be renamed, reordered or deleted, and no other folder
  can take its name.
- D24. The statistics have no video count, for the owner or for brands: the videos' heading already shows it.
- D25. (For the owner replaced by D40.) No brands yet: the "Əməkdaşlıq etdiyi brendlər" section and the brand count are not shown at all, to
  brands or to the owner. The owner adds the first brand while editing a video ("Hansı brend üçün çəkilib")
  or from the empty "Əməkdaşlıqlar" section (D35).
- D26. A green check stands after the name of a creator UGCMarket has approved, on the profile and on folder
  pages (`VerifiedBadge`, color token `--verified`). A profile that is still being checked has none.
- D27. Where the owner picks videos (a folder, a brand), the first box adds a new one. It comes back already
  chosen, and saving waits until its link has been checked.
- D28. One page, no separate dashboard. `/me` only leads to the signed-in creator's `/@handle` (no profile
  yet: the setup form), and links go to `/@handle` directly (`myPagePath`). What the page shows depends on who
  looks: a brand or a visitor gets the public page; the owner also gets what the old `/me` had, namely the
  "Profilinizi gücləndirin" card until the profile is complete, a refresh of the numbers behind the followers
  figure, a line when the Instagram account wasn't found, and a note while the profile is not approved.
  "Brend kimi bax" hides all of that. `/me/profile`, `/me/applications` and `/me/messages` stay pages of their own.
- D29. The profile's top is the same blurred background as a folder's, on phones and computers: the creator's
  three best videos, at one height (`PortfolioCover`). No videos yet: their photo, else a soft brand tint.
- D30. The creator can delete any folder of their own: from "⋯" on its card or from its edit window, after a
  confirmation. The videos stay on the page. "Hamısı" and "Əməkdaşlıqlar" can't be deleted. Without
  "Ən yaxşı işlər" the feed shows all videos, and a new video goes only to "Hamısı".
- D31. A brand sees the profile laid out like the creator's own page: the same small statistics, and
  "Əlaqə saxla" where the creator has their buttons (not floating over the page on phones). Brands also get
  the line that says what the numbers cover and when they were checked.
- D32. A video on a brand's page needs no step before it (founder, 2026-12-28; before: refused until the
  creator had added that brand). Its account joins "Əməkdaşlıq etdiyi brendlər" by itself, with the name and
  picture from Instagram, and the video is linked to it (`brandOfPost`). In `/me/profile` such videos stand under "Əməkdaşlıqlar"
  with the account's name. Private, deleted and
  repeated links are still refused, and an accepted application's video must still be the creator's own or a
  Collab post.
- D33. A creator starts with one folder, "Hamısı", next to the "Yeni portfolio" tile. "Əməkdaşlıqlar"
  (`/@aysel/emekdasliqlar`) appears second with the first video made for a brand and fills itself: the videos
  chosen for a brand, the ones found on a brand's page (D32) and the UGCMarket collaborations. It follows the
  brands, so taking a video off its brand takes it out. Also made in code (`autoFolders`); on its page the owner
  can add a brand. The three starting folders are gone: untouched ones are deleted by the migration, changed
  ones stay as the creator's own. An old link to "Ən yaxşı işlər" opens "Hamısı".
- D34. Views and likes of a video on a brand's page show on the video and don't count in any total: not in
  the statistics, not on folder cards, not on a folder page (founder, 2026-12-28). They are the brand's
  audience, and nobody checks who made the video. The line under the statistics says so. A video of an
  accepted UGCMarket collaboration still counts.
- D35. "Əməkdaşlıqlar" and "Portfoliolar" are two sections, one under the other (founder, 2026-12-28; before:
  one row, D33). Until a video is linked to a brand, the owner sees a "+" in "Əməkdaşlıqlar" that opens "Brend
  əlavə et"; brands don't see the empty section. Tabs were tried and refused.
- D36. "Hamısı" has no card (founder, 2026-12-28): all the videos are right below on the same page.
  `/@aysel/butun-videolar` still opens, for links already sent.
- D37. Adding a brand the creator already has links the chosen videos to it instead of refusing: a video added in
  that window from the brand's page has already added the brand (`brandOfPost`).
- D38. "Haqqında" in the brand's applicant window has the same design (founder, 2026-12-28): the listing and the
  creator's message stay on top, then topics, bio, statistics, brands, "Əməkdaşlıqlar", "Portfoliolar", videos and
  terms (`PortfolioPeek`). A brand or a folder shows its videos right there, and a video opens over the window.
- D39. "Əməkdaşlıqlar" is a folder, the first card in "Portfoliolar", not a section (founder, 2026-12-29; replaces
  the sections of D35), and it always exists (2026-12-31; before: only from the first linked video on, so a creator
  without one couldn't find it). While no video is linked to a brand, the owner sees it as a placeholder with a "+":
  "Brend əlavə et", or "Video seçin" when they have a brand without videos. Its page opens for them too. Brands,
  visitors and "Brend kimi bax" don't see it empty; its link leads them to "Hamısı".
- D40. "Əməkdaşlıq etdiyi brendlər" is always on the owner's page: without a brand it is a "+" alone, "Brend əlavə
  et" (founder, 2026-12-31; replaces D25 for the owner). Brands and visitors still don't see it empty.

Defaults chosen while building, open to change:

- D7. A video's name is the start of its Instagram caption until the creator types one.
- D8. The first three topics follow the site's topic list, because that is how they are saved.
- D9. The folder link comes from its name. After a rename the old link still leads to the folder.
- D10. Replaced by D33: there is no "Brendlər" folder filled by hand any more.
- D11. Brands without a video and empty folders are visible only to the owner.
- D12. Numbers refresh once a month (weekly until December 2026). The page says how old they are.

## Data

`supabase/migrations/20261231130000_creator_portfolio.sql`:

- `portfolio_folders`, `portfolio_folder_items` (many to many, with the order), `portfolio_folder_slugs`
  (links from before a rename). Only the creator's own folders are rows. The trigger that gave every creator
  three starting folders is dropped by `20261231150000_portfolio_no_starting_folders.sql`.
- `portfolio_brands`, `portfolio_brand_items`. Name and picture come from the brand's Instagram account.
  Brands of accepted UGCMarket collaborations are not stored: they are read from `post_submissions`.
  Videos from before D32 got their brands once, by `20261231170000_portfolio_brands_backfill.sql`.

`portfolio_items` and `portfolio_item_stats` are the videos and their numbers, unchanged. Totals are always
counted from them, never stored.

Until the migration is applied the page works without folders and brands, and their editing is hidden
(`editable: false`).

## Code

- Counting, formatting and links, without a server: `src/lib/portfolio.ts`. Every rule about folders (which exist,
  who sees them, the cards and the placeholder): `src/lib/portfolio-folders.ts`.
- Reads and writes: `src/server/services/portfolio.ts`, `portfolio-build.ts`, `portfolio-links.ts`.
- API: `GET /api/creators/[handle]/portfolio[/folder]`; the owner's under `/api/creators/me/portfolio`.
  Every change answers with the whole portfolio.
- Screens: `src/features/portfolio`. The address is served by `src/proxy.ts` from `(public)/creator/[handle]`.
- Sample data without signing in: `/ui-kit/portfolio?page=public|owner|folder|owner-folder`, plus
  `&data=worst|few|nobrands|old|empty` and `&folder=<slug>`. Links and saving work inside the tab, nothing reaches the database, a reload resets it.
