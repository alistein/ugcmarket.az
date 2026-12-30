-- Leads: brands on approved creators' pages become leads by themselves (founders, 2026-12-30; spec
-- https://claude.ai/artifact/Frqqm8niJtPoVodZnGTVV1, D1-D10).
--   source   'portfolio'  Kreatorun brendi: we know the brand from a creator who worked with it
--   added_by 'portfolio'  written by the admin panel's cron; outreach, so it counts in Statistika
-- Admin-only table: nothing in the main app reads these values. Until this is applied the cron adds nothing.

alter table public.leads drop constraint if exists leads_source_check;
alter table public.leads add constraint leads_source_check
  check (source in ('comment', 'post', 'ad', 'vacancy', 'similar', 'threads', 'portfolio', 'other'));

alter table public.leads drop constraint if exists leads_added_by_check;
alter table public.leads add constraint leads_added_by_check
  check (added_by in ('bot', 'admin', 'import', 'platform', 'portfolio'));
