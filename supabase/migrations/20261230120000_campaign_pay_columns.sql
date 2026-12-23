-- Pay is no longer readable with the public key.
--
-- The site hides a listing's pay from signed-out visitors and from other brands, but the check was only in
-- the API: anyone could read compensation_value and compensation_details of published listings from
-- PostgREST. Now both roles get SELECT on every column except those two. The API reads pay with the
-- service role after checking who asks (readPay in src/server/services/campaigns.ts).
--
-- DEPLOY THE CODE FIRST: the previous version reads these columns as anon / authenticated and would fail.
--
-- From now on a new column on campaigns needs its own `grant select (column)` here, or the API cannot read
-- it as the visitor. Row access (RLS) and the insert / update grants do not change.
revoke select on public.campaigns from anon, authenticated;

grant select (
  id, slug, brand_id, title, description, category, collaboration_model, network, deliverables,
  compensation_type, gift_type, currency, creators_needed, min_followers, city, deadline, requirements,
  usage_rights, status, published_at, archived_at, created_at, updated_at
) on public.campaigns to anon, authenticated;
