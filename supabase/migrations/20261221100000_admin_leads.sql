-- Admin panel: Leads ("Lidlər"), replacing the YouGile board of the lead-finder bot (founders, 2026-12-09;
-- spec https://claude.ai/artifact/GJ2nJKEn5WATy4PgBTTjkX, D1–D20).
--
-- 1. leads: one row per brand, creator or agency the founders may call. Filled by the bot (through the
--    admin API, LEADS_TOKEN), by hand and by a one-off YouGile import. Unique normalised Instagram handle and
--    website domain (D3). Creators are private people: no phone, WhatsApp, address or contact person (D4).
-- 2. lead_events: status history, call attempts, new signals, edits. The funnel and the bot's outcome feed
--    read it.
-- 3. lead_reports: the bot's daily and weekly reports, with the founders' reply (D15).
-- 4. admin_notes: 'lead' becomes a note target.
-- 5. admin_actions: admin_id nullable plus `actor` (admin, bot, system), so bot writes are audited (D13).
--
-- Written and read only by the admin server with the service role: RLS on, no policies, no grants.

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('brand', 'creator', 'agency')),
  handle text check (handle ~ '^[a-z0-9._]{1,30}$'),
  domain text check (char_length(domain) <= 200),
  name text not null check (char_length(name) between 1 and 120),
  status text not null default 'new'
    check (status in ('new', 'contacted', 'replied', 'registered', 'rejected')),
  temperature text not null default 'warm' check (temperature in ('hot', 'warm', 'cold')),
  score int check (score between -100 and 200),
  source text not null default 'other'
    check (source in ('comment', 'post', 'ad', 'vacancy', 'similar', 'threads', 'other')),
  signal text check (char_length(signal) <= 300),
  proof_url text check (char_length(proof_url) <= 500),
  language text check (language in ('az', 'ru')),
  category text check (char_length(category) <= 60),
  city text check (char_length(city) <= 60),
  followers int check (followers >= 0),
  about text check (char_length(about) <= 1000),
  contact_name text check (char_length(contact_name) <= 80),
  contact_role text check (char_length(contact_role) <= 80),
  contact_source_url text check (char_length(contact_source_url) <= 500),
  phone text check (char_length(phone) <= 40),
  whatsapp text check (char_length(whatsapp) <= 40),
  email text check (char_length(email) <= 120),
  website text check (char_length(website) <= 200),
  address text check (char_length(address) <= 200),
  smm_agency text check (char_length(smm_agency) <= 60),
  best_channel text check (best_channel in ('call', 'whatsapp', 'instagram', 'email')),
  best_time text check (char_length(best_time) <= 60),
  opener text check (char_length(opener) <= 400),
  bot_note text check (char_length(bot_note) <= 300),
  reject_reason text
    check (reject_reason in ('not_interested', 'no_budget', 'has_agency', 'no_answer', 'not_fit', 'duplicate')),
  -- Status the lead had before İmtina, for "Yenidən aç".
  reopen_status text check (reopen_status in ('new', 'contacted', 'replied', 'registered')),
  callback_at timestamptz,
  callback_notified_at timestamptz,
  call_attempts int not null default 0,
  matched_brand_id uuid references public.brands on delete set null,
  matched_creator_id uuid references public.creators on delete set null,
  -- A lead the founders rejected that later joined the platform (D7: never moved out of İmtina).
  on_platform_at timestamptz,
  -- A newer signal arrived from the bot after İmtina (D11).
  new_signal_at timestamptz,
  added_by text not null check (added_by in ('bot', 'admin', 'import')),
  added_by_admin uuid references public.profiles on delete set null,
  batch_id uuid,
  external_id text unique,
  status_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint leads_reason_only_rejected check ((status = 'rejected') = (reject_reason is not null)),
  -- Creators: only public bio facts (D4).
  constraint leads_creator_private check (
    type <> 'creator' or (
      phone is null and whatsapp is null and address is null
      and contact_name is null and contact_role is null and contact_source_url is null
    )
  )
);

create unique index if not exists leads_handle_key on public.leads (handle) where handle is not null;
create unique index if not exists leads_domain_key on public.leads (domain) where domain is not null;
create index if not exists leads_status_idx on public.leads (status, status_at desc);
create index if not exists leads_callback_idx on public.leads (callback_at)
  where callback_at is not null and callback_notified_at is null;
create index if not exists leads_created_idx on public.leads (created_at desc);

alter table public.leads enable row level security;
revoke all on public.leads from anon, authenticated;

drop trigger if exists leads_touch on public.leads;
create trigger leads_touch before update on public.leads
  for each row execute function public.touch_updated_at();

create table if not exists public.lead_events (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads on delete cascade,
  kind text not null
    check (kind in ('created', 'status', 'signal', 'callback', 'attempt', 'registered', 'import', 'edit')),
  from_status text,
  to_status text,
  reason text,
  actor text not null check (actor in ('bot', 'admin', 'system')),
  admin_id uuid references public.profiles on delete set null,
  payload jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists lead_events_lead_idx on public.lead_events (lead_id, created_at desc);
create index if not exists lead_events_created_idx on public.lead_events (created_at);

alter table public.lead_events enable row level security;
revoke all on public.lead_events from anon, authenticated;

create table if not exists public.lead_reports (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('daily', 'weekly', 'setup')),
  report_date date not null,
  body text not null check (char_length(body) between 1 and 4000),
  stats jsonb not null default '{}',
  reply text check (char_length(reply) <= 1000),
  replied_by uuid references public.profiles on delete set null,
  replied_at timestamptz,
  -- "leads.ready" push sent (held 20:00 to 09:00 Baku, D16).
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (kind, report_date)
);

alter table public.lead_reports enable row level security;
revoke all on public.lead_reports from anon, authenticated;

drop trigger if exists lead_reports_touch on public.lead_reports;
create trigger lead_reports_touch before update on public.lead_reports
  for each row execute function public.touch_updated_at();

-- Notes on leads.
alter table public.admin_notes drop constraint if exists admin_notes_target_type_check;
alter table public.admin_notes add constraint admin_notes_target_type_check
  check (target_type in ('creator', 'brand', 'campaign', 'lead'));

-- Audit rows written by the bot and by the system have no admin.
alter table public.admin_actions alter column admin_id drop not null;
alter table public.admin_actions add column if not exists actor text not null default 'admin';
alter table public.admin_actions drop constraint if exists admin_actions_actor_check;
alter table public.admin_actions add constraint admin_actions_actor_check
  check (actor in ('admin', 'bot', 'system') and (actor <> 'admin' or admin_id is not null));
