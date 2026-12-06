-- Brand dashboard, phase 3 (wiki decisions/brand-dashboard): the applications inbox and listing views.

-- ── What the brand's team thinks of an application ─────────────────────────
-- Private bookkeeping (D3): the creator never sees it and is never told. That is why it lives in its
-- own table and not in columns on `applications`: the creator can read their own application rows, and
-- column privileges would break every `select *` on that table.
-- No row = a new application nobody has opened yet.
create table public.application_reviews (
  application_id uuid primary key references public.applications on delete cascade,
  status text not null default 'new' check (status in ('new', 'shortlisted', 'contacted', 'declined')),
  note text check (note is null or char_length(note) <= 1000),
  -- First time someone on the brand's side opened it.
  seen_at timestamptz,
  status_by uuid references public.profiles on delete set null,
  updated_at timestamptz not null default now()
);
create trigger application_reviews_touch before update on public.application_reviews
  for each row execute function public.touch_updated_at();

-- Security definer: the applications read policy also lets the creator in, this must not.
create function public.application_is_my_brands(app uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.applications a
    join public.campaigns k on k.id = a.campaign_id
    join public.brands b on b.id = k.brand_id
    where a.id = app and b.profile_id = auth.uid()
  )
$$;
revoke execute on function public.application_is_my_brands(uuid) from public, anon;
grant execute on function public.application_is_my_brands(uuid) to authenticated;

alter table public.application_reviews enable row level security;
create policy "application_reviews: brand read" on public.application_reviews for select
  using (public.application_is_my_brands(application_id) or public.is_admin());
create policy "application_reviews: brand insert" on public.application_reviews for insert
  with check (public.application_is_my_brands(application_id));
create policy "application_reviews: brand update" on public.application_reviews for update
  using (public.application_is_my_brands(application_id))
  with check (public.application_is_my_brands(application_id));

revoke all on public.application_reviews from anon;

-- ── Listing views per day (D8) ─────────────────────────────────────────────
-- One row per listing per Baku day. Written only by the server (service role) when the public listing
-- page is opened by someone who is not the owner; read by the brand that owns the listing.
create table public.campaign_daily_views (
  campaign_id uuid not null references public.campaigns on delete cascade,
  day date not null,
  views integer not null default 0 check (views >= 0),
  primary key (campaign_id, day)
);

alter table public.campaign_daily_views enable row level security;
create policy "campaign_daily_views: owner read" on public.campaign_daily_views for select using (
  exists (select 1 from public.campaigns k join public.brands b on b.id = k.brand_id
          where k.id = campaign_id and b.profile_id = auth.uid())
  or public.is_admin());
revoke insert, update, delete on public.campaign_daily_views from anon, authenticated;

create function public.bump_campaign_view(c uuid, d date) returns void
language sql security definer set search_path = '' as $$
  insert into public.campaign_daily_views (campaign_id, day, views) values (c, d, 1)
  on conflict (campaign_id, day) do update set views = public.campaign_daily_views.views + 1
$$;
revoke execute on function public.bump_campaign_view(uuid, date) from public, anon, authenticated;
grant execute on function public.bump_campaign_view(uuid, date) to service_role;
