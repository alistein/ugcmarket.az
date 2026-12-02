-- PostHog `signup_completed` is sent once per account: the API claims this column atomically
-- (service role) the first time a new account calls /api/me. Existing accounts are marked as
-- already counted, so turning analytics on doesn't send a burst of old sign-ups.
alter table public.profiles add column signup_tracked_at timestamptz;
update public.profiles set signup_tracked_at = created_at;
