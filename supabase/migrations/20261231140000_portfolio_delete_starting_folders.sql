-- A creator may delete any of their portfolio folders, the three they started with too (founders, 2026-12-28).
-- The videos stay. "Bütün videolar" is not in the database, so it can't be deleted. New creators still start
-- with the three; nothing puts a deleted one back.
drop policy if exists "portfolio_folders: owner delete own" on public.portfolio_folders;
drop policy if exists "portfolio_folders: owner delete" on public.portfolio_folders;
create policy "portfolio_folders: owner delete" on public.portfolio_folders for delete using (
  exists (select 1 from public.creators c where c.id = creator_id and c.profile_id = auth.uid()));
