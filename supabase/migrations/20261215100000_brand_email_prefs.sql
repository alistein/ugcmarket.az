-- Brand e-mail preferences (spec "Brand e-mail preferences: 5 a day, daily summary, settings link",
-- D1–D14 agreed 2026-12-08; wiki decisions/brand-dashboard D7).
--
-- 1. New-application e-mails get a mode per person: every application, up to 5 or 10 a day, or off.
-- 2. A daily summary at 19:00 Baku, its own switch, on by default.
-- 3. A personal token for the e-mail settings page that works without signing in.
-- 4. A per-person daily counter: only e-mails that went out use a slot.

-- ── Preferences ────────────────────────────────────────────────────────────
alter table public.brand_notification_prefs
  add column new_application_mode text not null default 'capped5'
    check (new_application_mode in ('each', 'capped5', 'capped10', 'off')),
  add column daily_summary boolean not null default true,
  -- The settings link in every brand e-mail. Service role only: never readable through the API.
  add column email_token uuid not null default gen_random_uuid() unique;

-- D9: a switched-off new_application becomes "off"; everything else keeps the default (up to 5 a day).
-- The old boolean stays for now and is dropped in a later migration.
update public.brand_notification_prefs set new_application_mode = 'off' where new_application = false;

-- Members read their own switches but never the token: table-wide select becomes per column.
revoke select on public.brand_notification_prefs from authenticated;
grant select (profile_id, new_application, new_application_mode, daily_summary, post_submitted,
  deadline_soon, team_joined, updated_at) on public.brand_notification_prefs to authenticated;
grant insert (new_application_mode, daily_summary) on public.brand_notification_prefs to authenticated;
grant update (new_application_mode, daily_summary) on public.brand_notification_prefs to authenticated;

-- ── How many e-mails a person got today ────────────────────────────────────
-- One row per person, kind and Baku day. Service role only: RLS on, no policies.
create table public.brand_email_counts (
  profile_id uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('new_application', 'daily_summary')),
  day date not null,
  sent integer not null default 0 check (sent >= 0),
  primary key (profile_id, kind, day)
);

alter table public.brand_email_counts enable row level security;
revoke all on public.brand_email_counts from anon, authenticated;

-- Takes the next slot under the cap in one statement (two applications at once can't both take the
-- last one). Returns the slot taken (1, 2, ...) or 0 when the day is full.
create or replace function public.brand_email_take(p uuid, k text, d date, cap integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  if cap < 1 then
    return 0;
  end if;
  insert into public.brand_email_counts as c (profile_id, kind, day, sent)
  values (p, k, d, 1)
  on conflict (profile_id, kind, day) do update set sent = c.sent + 1 where c.sent < cap
  returning c.sent into n;
  return coalesce(n, 0);
end;
$$;

-- Gives a slot back when the e-mail did not go out (D4).
create or replace function public.brand_email_release(p uuid, k text, d date)
returns void
language sql
security definer
set search_path = public
as $$
  update public.brand_email_counts set sent = greatest(sent - 1, 0)
  where profile_id = p and kind = k and day = d;
$$;

revoke all on function public.brand_email_take(uuid, text, date, integer) from public, anon, authenticated;
revoke all on function public.brand_email_release(uuid, text, date) from public, anon, authenticated;
grant execute on function public.brand_email_take(uuid, text, date, integer) to service_role;
grant execute on function public.brand_email_release(uuid, text, date) to service_role;
