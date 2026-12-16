-- Admin panel: Leads as a Brand CRM (founders, 2026-12-16).
--
-- Every brand on the platform gets a lead with status 'registered', linked through leads.matched_brand_id.
-- The admin cron creates them (existing brands once, new brands as they sign up), so leads.added_by gets a
-- fourth value, 'platform': not outreach, left out of the funnel and the bot's outcome feed.
--
-- Written only by the admin server with the service role. Idempotent.

alter table public.leads drop constraint if exists leads_added_by_check;
alter table public.leads add constraint leads_added_by_check
  check (added_by in ('bot', 'admin', 'import', 'platform'));
