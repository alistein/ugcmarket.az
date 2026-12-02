-- Automated nudge e-mails ("flows"), spec: Profile completion nudges, D1–D15 agreed 2026-12-02.
--
-- 1. email_flows: per-flow settings the admin can change (on/off, timing). The flows themselves are code
--    (ugcmarket-admin server/flows/*), D1.
-- 2. email_flow_enrollments: one row per person per flow per series (up to 3 series, D13). Created for every
--    qualifying person even while a flow is off, so finishing on one's own is measured as a baseline.
-- 3. email_flow_sends: one row per e-mail sent by a flow, with the profile score at send and 72 h later.
-- Flow e-mails are logged like every other admin e-mail: email_messages (source 'flow', one row per flow step
-- per Baku day) and email_recipients, so delivery, opens, clicks, suppressions and unsubscribe work as before.
--
-- Read and written only by the admin server with the service role: RLS on, no policies. Re-running is safe.

alter table public.email_messages drop constraint if exists email_messages_source_check;
alter table public.email_messages
  add constraint email_messages_source_check check (source in ('manual', 'review', 'flow'));

-- One flow message per template ("creator_incomplete:2") per Baku day.
create unique index if not exists email_messages_flow_day_idx on public.email_messages
  (template, ((created_at at time zone 'Asia/Baku')::date)) where source = 'flow';

create table if not exists public.email_flows (
  key text primary key,
  enabled boolean not null default false,
  -- Null = the default written in code.
  first_wait_minutes int check (first_wait_minutes between 0 and 43200),
  interval_minutes int check (interval_minutes between 60 and 43200),
  max_sends int check (max_sends between 1 and 10),
  -- When the flow was last switched on (sends before it are spread into the window).
  enabled_at timestamptz,
  updated_by uuid references public.profiles on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.email_flows enable row level security;
revoke all on public.email_flows from anon, authenticated;

create table if not exists public.email_flow_enrollments (
  id uuid primary key default gen_random_uuid(),
  flow_key text not null,
  series int not null default 1 check (series between 1 and 3),
  profile_id uuid not null references public.profiles on delete cascade,
  state text not null default 'active'
    check (state in ('active', 'completed', 'exhausted', 'exited')),
  exit_reason text check (exit_reason in
    ('unsubscribed', 'bounced', 'complained', 'blocked', 'role_changed', 'no_email', 'admin', 'other_flow')),
  -- E-mails sent so far in this series.
  step int not null default 0,
  next_send_at timestamptz,
  -- 0–100: completeness, or 0 / 100 for yes-or-no goals.
  score_at_entry int not null default 0,
  score_now int not null default 0,
  last_progress_at timestamptz,
  entered_at timestamptz not null default now(),
  completed_at timestamptz,
  ended_at timestamptz,
  claimed_at timestamptz,
  attempts int not null default 0,
  last_error text,
  unique (flow_key, profile_id, series)
);
create index if not exists email_flow_enrollments_due_idx on public.email_flow_enrollments (next_send_at)
  where state = 'active';
create index if not exists email_flow_enrollments_profile_idx on public.email_flow_enrollments (profile_id);
create index if not exists email_flow_enrollments_flow_idx on public.email_flow_enrollments (flow_key, state);
alter table public.email_flow_enrollments enable row level security;
revoke all on public.email_flow_enrollments from anon, authenticated;

create table if not exists public.email_flow_sends (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.email_flow_enrollments on delete cascade,
  step int not null,
  recipient_id uuid references public.email_recipients on delete set null,
  score_at_send int not null default 0,
  missing_at_send text[] not null default '{}',
  score_after_72h int,
  created_at timestamptz not null default now(),
  unique (enrollment_id, step)
);
create index if not exists email_flow_sends_followup_idx on public.email_flow_sends (created_at)
  where score_after_72h is null;
alter table public.email_flow_sends enable row level security;
revoke all on public.email_flow_sends from anon, authenticated;
