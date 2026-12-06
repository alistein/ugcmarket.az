-- Brand dashboard, phase 5 (wiki decisions/brand-dashboard, D7): e-mail notifications for a brand's team.

-- ── Each member's own switches ─────────────────────────────────────────────
-- No row = everything on. The row is created the first time a member changes a switch.
create table public.brand_notification_prefs (
  profile_id uuid primary key references public.profiles on delete cascade,
  -- A creator applied to one of the brand's listings.
  new_application boolean not null default true,
  -- A live listing ends in 3 days.
  deadline_soon boolean not null default true,
  updated_at timestamptz not null default now()
);
create trigger brand_notification_prefs_touch before update on public.brand_notification_prefs
  for each row execute function public.touch_updated_at();

alter table public.brand_notification_prefs enable row level security;
create policy "brand_notification_prefs: own read" on public.brand_notification_prefs for select
  using (profile_id = auth.uid());
create policy "brand_notification_prefs: own insert" on public.brand_notification_prefs for insert
  with check (profile_id = auth.uid());
create policy "brand_notification_prefs: own update" on public.brand_notification_prefs for update
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

revoke all on public.brand_notification_prefs from anon, authenticated;
grant select on public.brand_notification_prefs to authenticated;
grant insert (profile_id, new_application, deadline_soon) on public.brand_notification_prefs to authenticated;
grant update (new_application, deadline_soon) on public.brand_notification_prefs to authenticated;

-- ── What was already sent ──────────────────────────────────────────────────
-- At most one e-mail per listing, per kind, per Baku day: the server inserts the row first and sends
-- only when the insert went through. Service role only: RLS is on and there are no policies.
create table public.brand_notification_log (
  campaign_id uuid not null references public.campaigns on delete cascade,
  kind text not null check (kind in ('new_application', 'deadline_soon')),
  day date not null,
  sent_at timestamptz not null default now(),
  primary key (campaign_id, kind, day)
);

alter table public.brand_notification_log enable row level security;
revoke all on public.brand_notification_log from anon, authenticated;
