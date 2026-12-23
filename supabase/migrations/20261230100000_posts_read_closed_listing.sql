-- A creator could not add the post link once the listing was closed ("Недостаточно прав", 2026-12-23).
--
-- "posts: read" joined campaigns, and a creator only sees published ones ("campaigns: public read
-- published"). On a closed listing the join was empty: the insert was refused, because the new row is
-- read back (RETURNING), and an existing post was hidden from its creator.
--
-- The creator's side no longer goes through campaigns. The brand's side is unchanged: its members see
-- their own listings in every status.
drop policy "posts: read" on public.post_submissions;
create policy "posts: read" on public.post_submissions for select using (
  exists (select 1 from public.applications a
          join public.creators c on c.id = a.creator_id
          where a.id = application_id and c.profile_id = auth.uid())
  or exists (select 1 from public.applications a
             join public.campaigns k on k.id = a.campaign_id
             where a.id = application_id and public.is_brand_member(k.brand_id))
  or public.is_admin());
