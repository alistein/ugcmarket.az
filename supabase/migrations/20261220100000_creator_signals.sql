-- Creator interest e-mails (spec "Creator interest notifications", D1–D15, agreed 2026-12-09):
-- a creator hears when a brand opens their application, views their profile, opens their contacts or
-- clicks their Instagram, in a batched e-mail that names the brand, plus a weekly digest on Mondays.

-- ── 1. What brands did ─────────────────────────────────────────────────────
-- One row per signal. Written only by the server (service role) right where the action runs; the
-- dedupe (one per brand, creator and kind per 7 days, D8) is done there too.
create table public.creator_signals (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.creators on delete cascade,
  brand_id uuid not null references public.brands on delete cascade,
  -- The brand member who did it. Kept for the record, never shown to the creator.
  actor_id uuid references public.profiles on delete set null,
  kind text not null check (kind in ('application_opened', 'profile_viewed', 'contacts_opened', 'instagram_clicked')),
  -- The brand's listing the creator applied to, when there is one: the e-mail names it.
  campaign_id uuid references public.campaigns on delete set null,
  created_at timestamptz not null default now(),
  -- Set once the interest sender has dealt with it: 'emailed', 'folded' (left for the weekly digest,
  -- D13), 'off' (switch off, no address, brand not approved) or 'failed'. The digest reads every
  -- signal of its week, whatever this says.
  handled text check (handled in ('emailed', 'folded', 'off', 'failed')),
  handled_at timestamptz
);
create index creator_signals_pending_idx on public.creator_signals (created_at) where handled is null;
create index creator_signals_creator_idx on public.creator_signals (creator_id, created_at desc);
create index creator_signals_dedupe_idx on public.creator_signals (creator_id, brand_id, kind, created_at desc);

alter table public.creator_signals enable row level security;
-- No policies: service role only for now. An in-app "who viewed you" list would add a read policy.
revoke all on public.creator_signals from anon, authenticated;

-- ── 2. What was sent ───────────────────────────────────────────────────────
-- One row per interest e-mail or digest. Counts the daily cap (2 interest e-mails per Baku day, D7),
-- the fold-in rule (5 in 7 days, D13), and keeps the digest to one per creator per week.
create table public.creator_interest_sends (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.creators on delete cascade,
  kind text not null check (kind in ('interest', 'digest')),
  -- Digest only: the Monday (Baku date) of the week it covers. Unique, so two runs never send twice.
  week date,
  signals smallint not null default 0,
  sent boolean not null default true,
  created_at timestamptz not null default now(),
  check ((kind = 'digest') = (week is not null))
);
create index creator_interest_sends_idx on public.creator_interest_sends (creator_id, kind, created_at desc);
create unique index creator_interest_sends_week_idx on public.creator_interest_sends (creator_id, week)
  where kind = 'digest';

alter table public.creator_interest_sends enable row level security;
revoke all on public.creator_interest_sends from anon, authenticated;

-- ── 3. The creator's two new switches (D14) ────────────────────────────────
alter table public.creator_notification_prefs
  add column brand_interest boolean not null default true,
  add column weekly_digest boolean not null default true;

grant select (brand_interest, weekly_digest) on public.creator_notification_prefs to authenticated;
grant insert (brand_interest, weekly_digest) on public.creator_notification_prefs to authenticated;
grant update (brand_interest, weekly_digest) on public.creator_notification_prefs to authenticated;
