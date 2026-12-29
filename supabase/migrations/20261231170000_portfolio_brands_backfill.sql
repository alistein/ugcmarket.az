-- Brands of the videos that were in portfolios before a brand's video brought its brand along (D32, live since
-- 2026-12-28, spec docs/specs/creator-portfolio.md). Those videos were never linked to a brand, so the page at
-- /@handle had no "Əməkdaşlıq etdiyi brendlər" for them, while the admin panel counted them from the accounts.
--
-- Only videos nobody has put under a brand, and only from before D32: a brand the creator removed since then
-- stays removed. An account whose brand is on UGCMarket gets its name and logo; the others start under their
-- username, and the creator can rename them.

create temporary table backfill as
select i.id as item_id, i.creator_id, lower(st.owner_handle) as handle
from public.portfolio_items i
join public.portfolio_item_stats st on st.portfolio_item_id = i.id
join public.creators c on c.id = i.creator_id
join public.creator_socials s on s.creator_id = i.creator_id and s.network = i.network
where i.network = 'instagram'
  and i.created_at < timestamptz '2026-12-29 00:00+04'
  and st.fetched_at is not null
  and lower(st.owner_handle) ~ '^[a-z0-9._]{1,30}$'
  -- Their own account, also under the username they signed up with.
  and lower(st.owner_handle) not in (lower(s.handle), lower(c.handle))
  and not exists (select 1 from public.portfolio_brand_items x where x.portfolio_item_id = i.id)
  -- A UGCMarket collaboration already shows its brand.
  and not exists (select 1 from public.post_submissions p where p.portfolio_item_id = i.id);

-- The brand on UGCMarket with this Instagram, if exactly one (as `platformBrandByInstagram` does).
with platform as (
  select lower(bc.instagram) as handle, min(b.id::text)::uuid as brand_id, min(b.name) as name, min(b.logo_url) as logo_url
  from public.brand_contacts bc
  join public.brands b on b.id = bc.brand_id
  where bc.instagram is not null
  group by 1
  having count(*) = 1
)
insert into public.portfolio_brands (creator_id, handle, name, avatar_url, brand_id)
select f.creator_id, f.handle, coalesce(nullif(left(btrim(p.name), 80), ''), f.handle), p.logo_url, p.brand_id
from (select distinct creator_id, handle from backfill) f
left join platform p on p.handle = f.handle
on conflict (creator_id, handle) do nothing;

insert into public.portfolio_brand_items (portfolio_brand_id, portfolio_item_id)
select b.id, f.item_id
from backfill f
join public.portfolio_brands b on b.creator_id = f.creator_id and b.handle = f.handle
on conflict do nothing;

drop table backfill;
