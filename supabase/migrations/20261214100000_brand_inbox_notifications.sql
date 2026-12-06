-- Brand dashboard: in-app notifications ("Bildirişlər") and more e-mail switches
-- (wiki decisions/brand-dashboard, "Notifications"). Builds on 20261212100000_brand_notifications.sql.

-- ── In-app notifications ───────────────────────────────────────────────────
-- One row per recipient (a brand member), so each person has their own read state. Rows are written
-- by the server (service role) for applications, posts, team joins and deadlines, and by the triggers
-- below for review results the admin panel decides. `data` is a snapshot for display (listing title,
-- creator or member name, review reason): it never holds contacts.
create table public.brand_notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles on delete cascade,
  brand_id uuid not null references public.brands on delete cascade,
  kind text not null check (kind in (
    'new_application', 'post_submitted', 'team_joined', 'deadline_soon',
    'listing_approved', 'listing_rejected', 'brand_approved', 'brand_rejected'
  )),
  campaign_id uuid references public.campaigns on delete cascade,
  application_id uuid references public.applications on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index brand_notifications_feed on public.brand_notifications (profile_id, brand_id, created_at desc);
create index brand_notifications_unread on public.brand_notifications (profile_id, brand_id)
  where read_at is null;

alter table public.brand_notifications enable row level security;
create policy "brand_notifications: own read" on public.brand_notifications for select
  using (profile_id = auth.uid());
create policy "brand_notifications: own update" on public.brand_notifications for update
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

revoke all on public.brand_notifications from anon, authenticated;
grant select on public.brand_notifications to authenticated;
grant update (read_at) on public.brand_notifications to authenticated;

-- ── Review results from the admin panel ────────────────────────────────────
-- The admin panel already e-mails these to the brand, so here they are in-app only.
create or replace function public.brand_notify_members(
  b uuid, k text, c uuid, d jsonb
) returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.brand_notifications (profile_id, brand_id, kind, campaign_id, data)
  select m.profile_id, b, k, c, d from public.brand_members m where m.brand_id = b;
$$;
revoke all on function public.brand_notify_members(uuid, text, uuid, jsonb) from public, anon, authenticated;

create or replace function public.brand_notify_on_listing_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status <> 'pending_review' or new.status not in ('published', 'rejected') then
    return new;
  end if;
  perform public.brand_notify_members(
    new.brand_id,
    case new.status when 'published' then 'listing_approved' else 'listing_rejected' end,
    new.id,
    jsonb_build_object('title', new.title)
  );
  return new;
end;
$$;
revoke all on function public.brand_notify_on_listing_review() from public, anon, authenticated;

drop trigger if exists brand_notify_listing_review on public.campaigns;
create trigger brand_notify_listing_review
  after update of status on public.campaigns
  for each row execute function public.brand_notify_on_listing_review();

create or replace function public.brand_notify_on_brand_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.review_status is not distinct from old.review_status
     or new.review_status not in ('approved', 'rejected') then
    return new;
  end if;
  perform public.brand_notify_members(
    new.id,
    case new.review_status when 'approved' then 'brand_approved' else 'brand_rejected' end,
    null,
    '{}'::jsonb
  );
  return new;
end;
$$;
revoke all on function public.brand_notify_on_brand_review() from public, anon, authenticated;

drop trigger if exists brand_notify_brand_review on public.brands;
create trigger brand_notify_brand_review
  after update of review_status on public.brands
  for each row execute function public.brand_notify_on_brand_review();

-- ── More e-mail switches ───────────────────────────────────────────────────
alter table public.brand_notification_prefs
  -- A creator sent the link to their published video.
  add column post_submitted boolean not null default true,
  -- Someone accepted an invitation to the team.
  add column team_joined boolean not null default true;

grant insert (post_submitted, team_joined) on public.brand_notification_prefs to authenticated;
grant update (post_submitted, team_joined) on public.brand_notification_prefs to authenticated;

-- The e-mail log also caps video e-mails at one per listing per Baku day.
alter table public.brand_notification_log drop constraint brand_notification_log_kind_check;
alter table public.brand_notification_log add constraint brand_notification_log_kind_check
  check (kind in ('new_application', 'deadline_soon', 'post_submitted'));
