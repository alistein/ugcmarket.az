-- Admin panel (admin.ugcmarket.az, see wiki decisions/admin-panel D14 and "Latest activity").
--
-- 1. admin_settings: small key/value store for the admin panel. Today it holds the Overview
--    validation targets ("targets"), the launch date ("launch_date") and the decision week
--    ("decision_week"). Written and read only by the admin server with the service role:
--    RLS on, no policies, no grants to anon/authenticated.
-- 2. admin_actions.meta: e-mail template, Resend id, changed fields of an admin action.
-- 3. Realtime: the Overview "Latest activity" feed subscribes (admin's own session, RLS applies)
--    to these tables as a change signal. Guarded so re-running is safe.

create table if not exists public.admin_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users on delete set null
);
alter table public.admin_settings enable row level security;
revoke all on public.admin_settings from anon, authenticated;

alter table public.admin_actions add column if not exists meta jsonb;

do $$
declare
  t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['profiles', 'campaigns', 'applications', 'post_submissions', 'creators', 'brands']
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
