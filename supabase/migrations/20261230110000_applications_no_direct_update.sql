-- A creator could move an accepted application to another brand's listing.
--
-- "applications: creator update own" let a creator PATCH their own row straight through PostgREST with the
-- public key. applications_guard_result() protects only the result columns, so campaign_id could be changed:
-- the application kept result = 'accepted' and appeared under a listing whose brand never accepted it.
--
-- Nothing uses this right: the message and the price are written once, with the application, and the result
-- is written by the server with the service role. The creator still inserts and reads their own rows.
drop policy if exists "applications: creator update own" on public.applications;
revoke update on public.applications from anon, authenticated;
