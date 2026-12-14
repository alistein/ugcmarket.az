-- How many times a brand did something to a creator (spec "Application status for creators": the
-- creator's Müraciətlərim shows "Instagram açıldı · 3 dəfə"; founders 2026-12-14).
-- A signal row is still one per brand, creator and kind per 7 days, so the interest e-mails send as
-- before. A repeat inside those 7 days no longer vanishes: it adds to `times` on that row.

alter table public.creator_signals
  add column times integer not null default 1 check (times >= 1),
  -- When it last counted. A repeat within 30 minutes is the same visit (a page refetch, a second
  -- click) and does not count again.
  add column last_at timestamptz;
update public.creator_signals set last_at = created_at;
alter table public.creator_signals
  alter column last_at set not null,
  alter column last_at set default now();

-- One atomic step, so two requests at once cannot both count. True when it counted.
create function public.bump_creator_signal(signal uuid) returns boolean
language sql security definer set search_path = '' as $$
  with bumped as (
    update public.creator_signals
    set times = times + 1, last_at = now()
    where id = signal and last_at < now() - interval '30 minutes'
    returning 1
  )
  select exists (select 1 from bumped)
$$;
-- Server only, like the table.
revoke execute on function public.bump_creator_signal(uuid) from public, anon, authenticated;
grant execute on function public.bump_creator_signal(uuid) to service_role;
