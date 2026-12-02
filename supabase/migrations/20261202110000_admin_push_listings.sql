-- Admin push: a new listing (wiki decisions/admin-push). Builds on 20261202100000_admin_push.sql.
--
-- 'listing.submitted' is queued when a listing leaves the brand's hands for the first time, or again
-- after a rejection: status goes from draft/rejected (or a fresh insert) to
--   - pending_review: the brand is not approved yet, the listing waits in the Review queue;
--   - published:      the brand is approved, the listing went live without review.
-- Edits, pause/unpause and closing never notify. Payload: public fields only (title, brand name).
-- Re-running is safe.

create or replace function public.push_on_listing_submitted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  brand_name text;
begin
  if new.status not in ('pending_review', 'published') then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status not in ('draft', 'rejected') then
    return new;
  end if;

  select b.name into brand_name from public.brands b where b.id = new.brand_id;

  insert into public.push_events (type, target_id, payload)
  values (
    'listing.submitted',
    new.id,
    jsonb_build_object(
      'title', new.title,
      'brand', brand_name,
      'needs_review', new.status = 'pending_review'
    )
  );
  return new;
end;
$$;

revoke all on function public.push_on_listing_submitted() from public, anon, authenticated;

drop trigger if exists push_listing_submitted on public.campaigns;
create trigger push_listing_submitted
  after insert or update of status on public.campaigns
  for each row execute function public.push_on_listing_submitted();
