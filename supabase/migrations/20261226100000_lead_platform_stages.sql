-- Leads: three platform stages after «Qeydiyyatdan keçdi» (founders 2026-12-18). The admin's cron moves a lead
-- forward on its own from what happens on the platform:
--   listing_created  «Elan yaradıldı»       a brand's listing was published (brands and agencies)
--   applied          «Müraciət edildi»      a creator applied (to the brand's listing, or the creator lead applied)
--   collaborating    «Əməkdaşlıq başladı»   the brand accepted an application (application_reviews.accepted)
-- Admin-only table: nothing in the main app reads these values.

alter table public.leads drop constraint if exists leads_status_check;
alter table public.leads add constraint leads_status_check
  check (status in ('new', 'contacted', 'replied', 'registered', 'listing_created', 'applied', 'collaborating',
                    'rejected'));

alter table public.leads drop constraint if exists leads_reopen_status_check;
alter table public.leads add constraint leads_reopen_status_check
  check (reopen_status in ('new', 'contacted', 'replied', 'registered', 'listing_created', 'applied',
                           'collaborating'));
