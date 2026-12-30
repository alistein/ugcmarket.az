-- Only approved creators apply (founders, 2026-12-30). Replaces 20261219100000, which let a pending creator
-- apply once the profile was 100%. Applications they sent before stay as they are.
drop policy "applications: creator insert" on public.applications;
create policy "applications: creator insert" on public.applications for insert with check (
  exists (select 1 from public.creators c where c.id = creator_id and c.profile_id = auth.uid()
          and c.review_status = 'approved')
  and exists (select 1 from public.campaigns k where k.id = campaign_id and k.status = 'published'));
