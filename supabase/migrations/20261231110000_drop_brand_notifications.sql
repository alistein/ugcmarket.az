-- The brand dashboard's in-app "Bildirişlər" is removed (founders, 2026-12-23). E-mail settings stay
-- (`brand_notification_prefs`, `brand_notification_log`). Undoes the in-app part of 20261214100000.
-- Deletes every saved notification: they are only copies of events that live in their own tables.

drop trigger if exists brand_notify_listing_review on public.campaigns;
drop trigger if exists brand_notify_brand_review on public.brands;
drop function if exists public.brand_notify_on_listing_review();
drop function if exists public.brand_notify_on_brand_review();
drop function if exists public.brand_notify_members(uuid, text, uuid, jsonb);
drop table if exists public.brand_notifications;
