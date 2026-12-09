-- Admin notes can be resolved (founders, 2026-12-09). A resolved note stays in the record's notes, greyed,
-- and no longer counts in the row badge, the avatar ring or the "Qeyd" filter. Any admin resolves or reopens.

alter table public.admin_notes add column if not exists resolved_at timestamptz;
alter table public.admin_notes add column if not exists resolved_by uuid references public.profiles on delete set null;

create index if not exists admin_notes_open_idx
  on public.admin_notes (target_type, target_id) where resolved_at is null;
