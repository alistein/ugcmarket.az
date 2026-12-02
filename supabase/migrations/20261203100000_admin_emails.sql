-- Admin Emails module (admin spec "Email Module", decisions D1–D14 agreed 2026-12-02).
--
-- 1. email_messages: one row per email written in the admin (manual) or per Review template per day
--    (source 'review'). Holds the editor body, the audience and the send state.
-- 2. email_recipients: who a message actually went to, frozen at send time, with the rendered HTML
--    (cleared after 90 days, D12), the Resend id and the delivery / open / click state.
-- 3. email_events: every Resend webhook event (id = svix-id, so a retried delivery is stored once).
-- 4. email_suppressions: addresses that bounced, complained or unsubscribed; sends skip them.
-- 5. email_message_stats: totals per message for the list (a view, not stored counters).
--
-- Everything is read and written only by the admin server with the service role:
-- RLS on, no policies, no grants to anon/authenticated. Re-running is safe.

create table if not exists public.email_messages (
  id uuid primary key default gen_random_uuid(),
  source text not null default 'manual' check (source in ('manual', 'review')),
  -- Review: the template name (review-approved-creator ...). Manual: null.
  template text,
  status text not null default 'draft'
    check (status in ('draft', 'scheduled', 'sending', 'sent', 'failed')),
  subject text not null default '',
  preheader text,
  -- Editor document (TipTap JSON). The server rebuilds the HTML from it with an allowlist.
  body jsonb not null default '{}',
  greeting boolean not null default true,
  lang text not null default 'az' check (lang in ('az', 'ru', 'en')),
  -- { "kind": "segment", "segment": "approved_creators" } or { "kind": "person", "profile_id": "…" }
  audience jsonb not null default '{}',
  recipient_count int not null default 0,
  scheduled_at timestamptz,
  sent_at timestamptz,
  claimed_at timestamptz,
  last_error text,
  created_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists email_messages_created_idx on public.email_messages (created_at desc);
create index if not exists email_messages_scheduled_idx on public.email_messages (scheduled_at)
  where status = 'scheduled';
-- One Review message per template per Baku day.
create unique index if not exists email_messages_review_day_idx on public.email_messages
  (template, ((created_at at time zone 'Asia/Baku')::date)) where source = 'review';
alter table public.email_messages enable row level security;
revoke all on public.email_messages from anon, authenticated;

create table if not exists public.email_recipients (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.email_messages on delete cascade,
  profile_id uuid references public.profiles on delete set null,
  email text not null,
  name text,
  -- Review emails are written per recipient language, so each row keeps its own subject.
  subject text,
  status text not null default 'queued' check (status in
    ('queued', 'sent', 'delivered', 'opened', 'clicked', 'bounced', 'complained', 'skipped', 'failed')),
  resend_id text unique,
  html text,
  error text,
  unsubscribe_token uuid not null default gen_random_uuid() unique,
  open_count int not null default 0,
  click_count int not null default 0,
  sent_at timestamptz,
  delivered_at timestamptz,
  first_opened_at timestamptz,
  first_clicked_at timestamptz,
  bounced_at timestamptz,
  complained_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists email_recipients_message_idx on public.email_recipients (message_id, created_at);
create index if not exists email_recipients_profile_idx on public.email_recipients (profile_id);
create index if not exists email_recipients_html_idx on public.email_recipients (created_at)
  where html is not null;
alter table public.email_recipients enable row level security;
revoke all on public.email_recipients from anon, authenticated;

create table if not exists public.email_events (
  id text primary key,
  recipient_id uuid references public.email_recipients on delete cascade,
  resend_id text not null,
  type text not null,
  url text,
  occurred_at timestamptz not null,
  payload jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists email_events_recipient_idx on public.email_events (recipient_id, occurred_at);
alter table public.email_events enable row level security;
revoke all on public.email_events from anon, authenticated;

create table if not exists public.email_suppressions (
  email text primary key check (email = lower(email)),
  reason text not null check (reason in ('bounced', 'complained', 'unsubscribed')),
  recipient_id uuid references public.email_recipients on delete set null,
  created_at timestamptz not null default now()
);
alter table public.email_suppressions enable row level security;
revoke all on public.email_suppressions from anon, authenticated;

create or replace view public.email_message_stats with (security_invoker = true) as
select
  r.message_id,
  count(*)::int as total,
  count(*) filter (where r.status not in ('queued', 'skipped', 'failed'))::int as sent,
  count(r.delivered_at)::int as delivered,
  count(r.first_opened_at)::int as opened,
  count(r.first_clicked_at)::int as clicked,
  count(r.bounced_at)::int as bounced,
  count(r.complained_at)::int as complained,
  count(*) filter (where r.status = 'failed')::int as failed
from public.email_recipients r
group by r.message_id;
revoke all on public.email_message_stats from anon, authenticated;

-- Link clicks per message (detail screen): unique recipients per URL.
create or replace view public.email_link_stats with (security_invoker = true) as
select r.message_id, e.url, count(distinct e.recipient_id)::int as clicks
from public.email_events e
join public.email_recipients r on r.id = e.recipient_id
where e.type = 'email.clicked' and e.url is not null
group by r.message_id, e.url;
revoke all on public.email_link_stats from anon, authenticated;

-- Images placed in admin emails (editor "Image" button). Public read, because mail clients load them
-- without a session; only the admin server (service role) uploads. 5 MB, common image types.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('email-assets', 'email-assets', true, 5242880, array['image/png', 'image/jpeg', 'image/gif', 'image/webp'])
on conflict (id) do nothing;
