-- Admin push notifications (wiki decisions/admin-push).
--
-- 1. push_subscriptions: one row per admin device that turned push on (Web Push endpoint + keys).
-- 2. push_events: outbox. Anything that should become a push writes one row; the admin server
--    (admin.ugcmarket.az/api/push/dispatch, called by a Database Webhook on INSERT and a cron)
--    claims pending rows, sends, and marks them sent or failed.
-- 3. Triggers: a new creator or brand writes 'creator.joined' / 'brand.joined'. Payload holds
--    public fields only (name, handle), never contacts.
-- 4. claim_push_events(): hands out pending rows once, even with the webhook and the cron
--    running at the same time (FOR UPDATE SKIP LOCKED). A claimed row that was never finished
--    (crashed function) becomes claimable again after 2 minutes.
--
-- Both tables are read and written only by the admin server with the service role:
-- RLS on, no policies, no grants to anon/authenticated. Re-running is safe.

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.profiles on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  lang text not null default 'az' check (lang in ('az', 'ru')),
  user_agent text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists push_subscriptions_admin_idx on public.push_subscriptions (admin_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;

create table if not exists public.push_events (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type ~ '^[a-z_]+\.[a-z_]+$'),
  target_id uuid,
  payload jsonb not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  attempts int not null default 0,
  last_error text,
  claimed_at timestamptz,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists push_events_pending_idx on public.push_events (created_at) where status = 'pending';
alter table public.push_events enable row level security;
revoke all on public.push_events from anon, authenticated;

create or replace function public.claim_push_events(max_rows int default 50)
returns setof public.push_events
language sql
security definer
set search_path = ''
as $$
  update public.push_events e
  set claimed_at = now(), attempts = e.attempts + 1
  where e.id in (
    select p.id from public.push_events p
    where p.status = 'pending'
      and (p.claimed_at is null or p.claimed_at < now() - interval '2 minutes')
    order by p.created_at
    limit max_rows
    for update skip locked
  )
  returning e.*;
$$;
revoke all on function public.claim_push_events(int) from public, anon, authenticated;
grant execute on function public.claim_push_events(int) to service_role;

create or replace function public.push_on_creator_joined()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.push_events (type, target_id, payload)
  values ('creator.joined', new.id, jsonb_build_object('name', new.display_name, 'handle', new.handle));
  return new;
end;
$$;

create or replace function public.push_on_brand_joined()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.push_events (type, target_id, payload)
  values ('brand.joined', new.id, jsonb_build_object('name', new.name));
  return new;
end;
$$;

revoke all on function public.push_on_creator_joined() from public, anon, authenticated;
revoke all on function public.push_on_brand_joined() from public, anon, authenticated;

drop trigger if exists push_creator_joined on public.creators;
create trigger push_creator_joined
  after insert on public.creators
  for each row execute function public.push_on_creator_joined();

drop trigger if exists push_brand_joined on public.brands;
create trigger push_brand_joined
  after insert on public.brands
  for each row execute function public.push_on_brand_joined();
