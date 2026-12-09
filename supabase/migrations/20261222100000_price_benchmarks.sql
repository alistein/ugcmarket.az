-- Free SEO tool "Reels price calculator" (/tools/price-calculator): what approved creators ask per
-- Instagram format, grouped by follower count. Creators are not public (20261207100000), so the
-- tool reads only these aggregates: no creator, handle or single price ever leaves this function.
-- A group needs at least 5 prices, otherwise it is left out.
--
-- Buckets (followers): 0 = under 5k, 1 = 5k-20k, 2 = 20k-50k, 3 = 50k-100k, 4 = 100k and more.
-- Followers: the checked number (creator_social_stats) when its handle matches, else self-reported.

create or replace function public.price_benchmarks()
returns table (format text, bucket smallint, n integer, p25 numeric, p50 numeric, p75 numeric)
language sql
stable
security definer
set search_path = public
as $$
  with priced as (
    select
      p.format::text as format,
      p.amount,
      coalesce(
        (select st.followers from public.creator_social_stats st
          where st.creator_id = c.id and st.network = 'instagram'
            and lower(st.handle) = lower(so.handle) and st.followers is not null
          limit 1),
        so.followers
      ) as followers
    from public.creator_prices p
    join public.creators c on c.id = p.creator_id and c.review_status = 'approved'
    join public.creator_socials so on so.creator_id = c.id and so.network = 'instagram'
    where p.currency = 'AZN' and p.amount > 0 and p.format in ('reels', 'stories', 'post')
  ),
  bucketed as (
    select format, amount,
      (case
        when followers < 5000 then 0
        when followers < 20000 then 1
        when followers < 50000 then 2
        when followers < 100000 then 3
        else 4
      end)::smallint as bucket
    from priced
    where followers is not null and followers > 0
  )
  select format, bucket, count(*)::integer as n,
    round(percentile_cont(0.25) within group (order by amount)::numeric) as p25,
    round(percentile_cont(0.5) within group (order by amount)::numeric) as p50,
    round(percentile_cont(0.75) within group (order by amount)::numeric) as p75
  from bucketed
  group by format, bucket
  having count(*) >= 5
  order by format, bucket;
$$;

revoke execute on function public.price_benchmarks() from public;
grant execute on function public.price_benchmarks() to anon, authenticated;
