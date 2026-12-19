-- Collaboration video: the Reel link a creator adds after the brand accepted them
-- (spec docs/specs/collab-video.md, agreed 2026-12-19).
--
-- 1. One link per application (D1). The creator sends a link only; the numbers come from the linked
--    portfolio item's stats (D3). Self-reported numbers are gone, so `views` may be empty.
-- 2. The portfolio item the post is linked to, and a snapshot of its numbers taken when the creator
--    removes that item from the portfolio (the application keeps the link and the last numbers).
-- 3. `seen_by_brand_at`: someone on the brand's team opened the video (D4; no confirm step).
-- 4. Only accepted applications can have a post (D5). Creators write only their own; brand members
--    only mark it seen or confirmed.

-- ── 1 + 2 + 3. Columns ───────────────────────────────────────────────────
alter table public.post_submissions
  alter column views drop not null,
  alter column posted_at type timestamptz using posted_at::timestamptz,
  add column portfolio_item_id uuid references public.portfolio_items on delete set null,
  add column thumbnail_url text,
  add column seen_by_brand_at timestamptz,
  -- When the snapshot columns (views, likes, comments, posted_at, thumbnail_url) were last copied.
  add column stats_at timestamptz;

-- D1. Older test rows may hold several links per application: keep the newest.
delete from public.post_submissions p
  using public.post_submissions q
  where p.application_id = q.application_id
    and (p.created_at, p.id) < (q.created_at, q.id);
create unique index post_submissions_application_id_key on public.post_submissions (application_id);
create index post_submissions_portfolio_item_id_idx on public.post_submissions (portfolio_item_id)
  where portfolio_item_id is not null;

-- ── 4. RLS ───────────────────────────────────────────────────────────────
-- Read stays as it is (the creator and the brand's team). Insert and update by the creator: only on
-- their own application, and only once the brand accepted it (D5).
drop policy if exists "posts: creator insert" on public.post_submissions;
create policy "posts: creator insert" on public.post_submissions for insert with check (
  exists (select 1 from public.applications a join public.creators c on c.id = a.creator_id
          where a.id = application_id and c.profile_id = auth.uid() and a.result = 'accepted'));
create policy "posts: creator update" on public.post_submissions for update using (
  exists (select 1 from public.applications a join public.creators c on c.id = a.creator_id
          where a.id = application_id and c.profile_id = auth.uid() and a.result = 'accepted'))
  with check (
  exists (select 1 from public.applications a join public.creators c on c.id = a.creator_id
          where a.id = application_id and c.profile_id = auth.uid() and a.result = 'accepted'));
-- "posts: brand confirm" (brand members may update) stays: the guard below narrows what they change.

-- Who may change which column. The creator: the link and its numbers, never the brand's marks (except
-- clearing "seen" when they send a new link). The brand's team: only its marks. The server (service
-- role) and migrations: anything.
create or replace function public.post_submissions_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  is_creator boolean;
begin
  -- The request's role, not current_user: inside a security definer function that is the owner.
  -- No request role (a migration, psql) or the service role: anything goes.
  if coalesce(auth.role(), 'service_role') not in ('anon', 'authenticated') then
    return new;
  end if;
  if new.application_id is distinct from old.application_id then
    raise exception 'a post stays with its application' using errcode = '42501';
  end if;
  select exists (
    select 1 from public.applications a join public.creators c on c.id = a.creator_id
    where a.id = new.application_id and c.profile_id = auth.uid()
  ) into is_creator;
  if is_creator then
    if new.confirmed_by_brand_at is distinct from old.confirmed_by_brand_at
       or (new.seen_by_brand_at is distinct from old.seen_by_brand_at and new.seen_by_brand_at is not null) then
      raise exception 'the brand marks a post, not the creator' using errcode = '42501';
    end if;
  elsif new.url is distinct from old.url
     or new.portfolio_item_id is distinct from old.portfolio_item_id
     or new.views is distinct from old.views
     or new.likes is distinct from old.likes
     or new.comments is distinct from old.comments
     or new.shares is distinct from old.shares
     or new.saves is distinct from old.saves
     or new.posted_at is distinct from old.posted_at
     or new.thumbnail_url is distinct from old.thumbnail_url
     or new.stats_at is distinct from old.stats_at
     or new.screenshot_path is distinct from old.screenshot_path
     or new.self_reported is distinct from old.self_reported
     or new.created_at is distinct from old.created_at then
    raise exception 'the brand may only mark a post as seen or confirmed' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger post_submissions_guard before update on public.post_submissions
  for each row execute function public.post_submissions_guard();
