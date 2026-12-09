-- Admin panel: internal notes on creators, brands and listings (founders, 2026-12-09).
--
-- Any admin can add a note to a row of Review, Creators, Brands or Listings; every admin sees every
-- note. A Review item is the same creator / brand / listing, so its notes follow it to the other screens.
-- Written and read only by the admin server with the service role: RLS on, no policies, no grants.

create table if not exists public.admin_notes (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('creator', 'brand', 'campaign')),
  target_id uuid not null,
  admin_id uuid references public.profiles on delete set null,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists admin_notes_target_idx
  on public.admin_notes (target_type, target_id, created_at desc);

alter table public.admin_notes enable row level security;
revoke all on public.admin_notes from anon, authenticated;

drop trigger if exists admin_notes_touch on public.admin_notes;
create trigger admin_notes_touch before update on public.admin_notes
  for each row execute function public.touch_updated_at();
