-- Creators are no longer readable straight from the database with the public (anon) key or by
-- any signed-in user. Until now "approved" meant anyone could list every approved creator with
-- their socials, prices and portfolio by querying PostgREST directly (scraping risk).
--
-- Public pages (profile, landing showcase) now read through /api with the service role, which
-- selects public fields only. Direct reads stay for:
--   - the creator themself, and admins;
--   - a brand, for creators who applied to one of its listings (applicants list, avatar stack).
-- creator_socials, creator_prices, portfolio_items, creator_social_stats and portfolio_item_stats
-- read through "exists (select 1 from creators ...)", so they follow this rule automatically.
--
-- The brand check runs as a security definer function: applications' own read policy looks at
-- creators, so a plain subquery here would make the two policies call each other.

create function public.creator_applied_to_my_brand(cr uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.applications a
    join public.campaigns k on k.id = a.campaign_id
    join public.brands b on b.id = k.brand_id
    where a.creator_id = cr and b.profile_id = auth.uid()
  )
$$;

revoke execute on function public.creator_applied_to_my_brand(uuid) from public;
-- anon too: the policy calls it for every reader (it returns false without a session).
grant execute on function public.creator_applied_to_my_brand(uuid) to anon, authenticated;

drop policy "creators: public read approved" on public.creators;

create policy "creators: read own, admin, or my applicant" on public.creators for select
  using (
    profile_id = auth.uid()
    or public.is_admin()
    or public.creator_applied_to_my_brand(id)
  );
