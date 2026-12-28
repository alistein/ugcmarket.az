-- Leads: the stage «Təsdiqləndi» between «Qeydiyyatdan keçdi» and «Elan yaradıldı» (founders 2026-12-25).
--   approved   the linked brand (or creator) passed Yoxlama: moved at once by the admin's review, else by its cron
-- Admin-only table: nothing in the main app reads these values.

alter table public.leads drop constraint if exists leads_status_check;
alter table public.leads add constraint leads_status_check
  check (status in ('new', 'contacted', 'replied', 'registered', 'approved', 'listing_created', 'applied',
                    'collaborating', 'rejected'));

alter table public.leads drop constraint if exists leads_reopen_status_check;
alter table public.leads add constraint leads_reopen_status_check
  check (reopen_status in ('new', 'contacted', 'replied', 'registered', 'approved', 'listing_created', 'applied',
                           'collaborating'));
