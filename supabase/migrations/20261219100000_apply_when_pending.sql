-- Approval and applying are separate (founders, 2026-12-08): a pending creator may apply once the profile
-- is 100% (checked in services/applications.ts); a rejected one never can. The insert policy still asked
-- for 'approved', so pending creators got a server error on Apply.
drop policy "applications: creator insert" on public.applications;
create policy "applications: creator insert" on public.applications for insert with check (
  exists (select 1 from public.creators c where c.id = creator_id and c.profile_id = auth.uid()
          and c.review_status <> 'rejected')
  and exists (select 1 from public.campaigns k where k.id = campaign_id and k.status = 'published'));
