-- Listings that ended without a decision (founders, 2026-12-30): the morning after the deadline the server
-- closes the listing and declines everyone the brand neither accepted nor answered. Their reason is its own,
-- because "filled" would tell them that somebody else was chosen. Only the server writes it
-- (applications_guard_result); a brand cannot pick it.
alter table public.applications drop constraint if exists applications_result_reason_check;
alter table public.applications add constraint applications_result_reason_check
  check (result_reason in ('not_fit', 'filled', 'price', 'other', 'expired'));
