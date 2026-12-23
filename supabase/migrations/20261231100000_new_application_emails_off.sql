-- New-application e-mails are off by default; the 19:00 daily summary is enough (founders, 2026-12-23).
-- A brand member can still turn them on in Parametrlər (each, up to 5 or up to 10 a day).

alter table public.brand_notification_prefs alter column new_application_mode set default 'off';

-- Everyone e-mailed so far has a saved row with the old default, so 'capped5' does not mean it was chosen.
-- Kept as they are: "each" and "up to 10" (real choices), and people who turned the daily summary off
-- (they would get nothing about new applications).
update public.brand_notification_prefs
set new_application_mode = 'off'
where new_application_mode = 'capped5' and daily_summary;
