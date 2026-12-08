-- Application results for creators, sent in the brand's name, and every main-app e-mail in the admin
-- panel (spec "Application results for creators", D1–D15 agreed 2026-12-08).
--
-- 1. A new brand status, accepted («Qəbul edildi»). Accepted and declined are the two results the
--    creator is told about (D1, D2); new, shortlisted and contacted stay private to the team.
-- 2. The creator-visible result on `applications`, written only by the server.
-- 3. At most one result e-mail per application per result (D5).
-- 4. The creator's e-mail switch and settings-link token (D10).
-- 5. email_messages.source gets 'system': every e-mail the main app sends is logged (D11, D12).

-- ── 1. The brand's status ─────────────────────────────────────────────────
alter table public.application_reviews drop constraint if exists application_reviews_status_check;
alter table public.application_reviews add constraint application_reviews_status_check
  check (status in ('new', 'shortlisted', 'contacted', 'accepted', 'declined'));

-- ── 2. The result the creator sees ────────────────────────────────────────
-- Null while undecided. Reason and note only for declined (D3); the team's own note stays in
-- application_reviews and never reaches the creator.
alter table public.applications
  add column result text check (result in ('accepted', 'declined')),
  add column result_reason text check (result_reason in ('not_fit', 'filled', 'price', 'other')),
  add column result_note text check (result_note is null or char_length(result_note) <= 300),
  add column result_at timestamptz;

-- Creators may update their own application (message, price), so the result columns are guarded:
-- only the server (service role) or a migration may set them.
create or replace function public.applications_guard_result() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') and (
    (tg_op = 'INSERT' and (new.result is not null or new.result_reason is not null
                           or new.result_note is not null or new.result_at is not null))
    or (tg_op = 'UPDATE' and (new.result is distinct from old.result
                              or new.result_reason is distinct from old.result_reason
                              or new.result_note is distinct from old.result_note
                              or new.result_at is distinct from old.result_at))
  ) then
    raise exception 'application result is written by the server only' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger applications_guard_result before insert or update on public.applications
  for each row execute function public.applications_guard_result();

-- ── 3. Result e-mails sent ────────────────────────────────────────────────
-- The primary key is the "at most once" (D5): moving back and forth never sends twice.
create table public.application_result_emails (
  application_id uuid not null references public.applications on delete cascade,
  result text not null check (result in ('accepted', 'declined')),
  sent_at timestamptz not null default now(),
  primary key (application_id, result)
);
alter table public.application_result_emails enable row level security;
revoke all on public.application_result_emails from anon, authenticated;

-- ── 4. The creator's e-mail settings ──────────────────────────────────────
-- No row = the defaults (results on). The token opens /email-settings/<token> without signing in;
-- like the brand table, it is never readable through the API.
create table public.creator_notification_prefs (
  profile_id uuid primary key references public.profiles on delete cascade,
  application_results boolean not null default true,
  email_token uuid not null default gen_random_uuid() unique,
  updated_at timestamptz not null default now()
);
create trigger creator_notification_prefs_touch before update on public.creator_notification_prefs
  for each row execute function public.touch_updated_at();

alter table public.creator_notification_prefs enable row level security;
create policy "creator_notification_prefs: own read" on public.creator_notification_prefs for select
  using (profile_id = auth.uid());
create policy "creator_notification_prefs: own insert" on public.creator_notification_prefs for insert
  with check (profile_id = auth.uid());
create policy "creator_notification_prefs: own update" on public.creator_notification_prefs for update
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

revoke all on public.creator_notification_prefs from anon, authenticated;
grant select (profile_id, application_results, updated_at) on public.creator_notification_prefs to authenticated;
grant insert (profile_id, application_results) on public.creator_notification_prefs to authenticated;
grant update (application_results) on public.creator_notification_prefs to authenticated;

-- ── 5. System e-mails in the admin Emails screen ──────────────────────────
-- One row per template per Baku day (D12), like Review and flow e-mails; recipients inside.
alter table public.email_messages drop constraint if exists email_messages_source_check;
alter table public.email_messages
  add constraint email_messages_source_check check (source in ('manual', 'review', 'flow', 'system'));
create unique index if not exists email_messages_system_day_idx on public.email_messages
  (template, ((created_at at time zone 'Asia/Baku')::date)) where source = 'system';
