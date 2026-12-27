-- Creator portfolio (spec docs/specs/creator-portfolio.md): the profile becomes a page creators share
-- outside, with folders ("Portfoliolar") that each have their own link, and the brands they worked with.
--
-- 1. portfolio_folders: named groups of videos. Every creator starts with three (kind is set on them):
--    they can be renamed, never deleted. The slug is written by a trigger from the name; the slugs a
--    folder had before stay in portfolio_folder_slugs, so links already sent keep opening it.
-- 2. portfolio_folder_items: a video can be in many folders, like a playlist.
-- 3. portfolio_brands: brands the creator worked with outside UGCMarket, added by Instagram link. The
--    row is written by the server only (the name and photo come from the lookup). Brands of accepted
--    UGCMarket collaborations are not stored here: the server reads them from post_submissions.
-- 4. portfolio_brand_items: which videos were made for which brand.
--
-- Creators are not readable with the public key (20261207100000), so these tables aren't either: the
-- public pages read them through /api with the service role. Here only the owner reads and writes.
-- Numbers are never stored on folders or brands: they are always counted from portfolio_item_stats.

-- ── 1. Folders ───────────────────────────────────────────────────────────
create table public.portfolio_folders (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.creators on delete cascade,
  -- Set on the three folders every creator starts with; null on the ones they create.
  kind text check (kind in ('best', 'brands', 'personal')),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  description text check (char_length(description) <= 200),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (creator_id, slug),
  unique (creator_id, kind)
);

create table public.portfolio_folder_slugs (
  creator_id uuid not null references public.creators on delete cascade,
  slug text not null,
  folder_id uuid not null references public.portfolio_folders on delete cascade,
  created_at timestamptz not null default now(),
  primary key (creator_id, slug)
);
create index portfolio_folder_slugs_folder_idx on public.portfolio_folder_slugs (folder_id);

create table public.portfolio_folder_items (
  folder_id uuid not null references public.portfolio_folders on delete cascade,
  portfolio_item_id uuid not null references public.portfolio_items on delete cascade,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (folder_id, portfolio_item_id)
);
create index portfolio_folder_items_item_idx on public.portfolio_folder_items (portfolio_item_id);

-- The folder's link from its name: unique for the creator, and never a slug another of their folders
-- had before (that link still has to open the other folder).
create function public.set_portfolio_folder_slug() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  base text;
  candidate text;
  n int := 1;
begin
  if tg_op = 'UPDATE' and new.name is not distinct from old.name then
    new.slug := old.slug;
    return new;
  end if;
  -- The three starting folders come with their slug.
  if tg_op = 'INSERT' and new.slug is not null then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtext('portfolio_folder:' || new.creator_id::text));
  base := coalesce(public.slugify(new.name), 'portfolio');
  -- "şəxsi" (personal) would read as "sexsi" in a link.
  base := regexp_replace(base, '(^|-)sexs', '\1shexs', 'g');
  candidate := base;
  while exists (select 1 from public.portfolio_folders f
                where f.creator_id = new.creator_id and f.slug = candidate and f.id <> new.id)
     or exists (select 1 from public.portfolio_folder_slugs s
                where s.creator_id = new.creator_id and s.slug = candidate and s.folder_id <> new.id) loop
    n := n + 1;
    candidate := base || '-' || n;
  end loop;
  new.slug := candidate;
  return new;
end
$$;
create trigger portfolio_folders_slug before insert or update on public.portfolio_folders
  for each row execute function public.set_portfolio_folder_slug();

create function public.keep_portfolio_folder_slug() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.portfolio_folder_slugs where creator_id = new.creator_id and slug = new.slug;
  insert into public.portfolio_folder_slugs (creator_id, slug, folder_id)
    values (old.creator_id, old.slug, old.id)
    on conflict (creator_id, slug) do update set folder_id = excluded.folder_id;
  return null;
end
$$;
create trigger portfolio_folders_keep_slug after update on public.portfolio_folders
  for each row when (old.slug is distinct from new.slug)
  execute function public.keep_portfolio_folder_slug();

create trigger portfolio_folders_touch before update on public.portfolio_folders
  for each row execute function public.touch_updated_at();

-- The three folders every creator starts with, for new creators and for everyone who is here already.
create function public.add_default_portfolio_folders(cr uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.portfolio_folders (creator_id, kind, name, slug, position) values
    (cr, 'best', 'Ən yaxşı işlər', 'en-yaxsi-isler', 0),
    (cr, 'brands', 'Brendlər', 'brendler', 1),
    (cr, 'personal', 'Şəxsi', 'shexsi', 2)
  on conflict do nothing
$$;
revoke execute on function public.add_default_portfolio_folders(uuid) from public, anon, authenticated;

create function public.creator_default_portfolio_folders() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.add_default_portfolio_folders(new.id);
  return null;
end
$$;
create trigger creators_default_portfolio_folders after insert on public.creators
  for each row execute function public.creator_default_portfolio_folders();

select public.add_default_portfolio_folders(id) from public.creators;

-- Until now the portfolio asked for "your best works": what is in it starts in "Ən yaxşı işlər".
insert into public.portfolio_folder_items (folder_id, portfolio_item_id, position)
select f.id, i.id, i.position
from public.portfolio_items i
join public.portfolio_folders f on f.creator_id = i.creator_id and f.kind = 'best';

-- ── 2. Brands ────────────────────────────────────────────────────────────
create table public.portfolio_brands (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.creators on delete cascade,
  -- Instagram username of the brand's account, lowercased.
  handle text not null check (handle ~ '^[a-z0-9._]{1,30}$'),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  -- Our stored copy of the account's photo.
  avatar_url text,
  -- The same brand on UGCMarket, when there is one: keeps it from being listed twice.
  brand_id uuid references public.brands on delete set null,
  created_at timestamptz not null default now(),
  unique (creator_id, handle)
);
create index portfolio_brands_brand_idx on public.portfolio_brands (brand_id) where brand_id is not null;

create table public.portfolio_brand_items (
  portfolio_brand_id uuid not null references public.portfolio_brands on delete cascade,
  portfolio_item_id uuid not null references public.portfolio_items on delete cascade,
  created_at timestamptz not null default now(),
  primary key (portfolio_brand_id, portfolio_item_id)
);
create index portfolio_brand_items_item_idx on public.portfolio_brand_items (portfolio_item_id);

-- ── 3. RLS: the owner only ───────────────────────────────────────────────
alter table public.portfolio_folders enable row level security;
alter table public.portfolio_folder_slugs enable row level security;
alter table public.portfolio_folder_items enable row level security;
alter table public.portfolio_brands enable row level security;
alter table public.portfolio_brand_items enable row level security;

create policy "portfolio_folders: owner read" on public.portfolio_folders for select using (
  exists (select 1 from public.creators c where c.id = creator_id and c.profile_id = auth.uid())
  or public.is_admin());
create policy "portfolio_folders: owner insert" on public.portfolio_folders for insert with check (
  exists (select 1 from public.creators c where c.id = creator_id and c.profile_id = auth.uid()));
create policy "portfolio_folders: owner update" on public.portfolio_folders for update using (
  exists (select 1 from public.creators c where c.id = creator_id and c.profile_id = auth.uid()))
  with check (
  exists (select 1 from public.creators c where c.id = creator_id and c.profile_id = auth.uid()));
-- The starting folders stay (deleting the creator still removes them: a cascade is not checked here).
create policy "portfolio_folders: owner delete own" on public.portfolio_folders for delete using (
  kind is null
  and exists (select 1 from public.creators c where c.id = creator_id and c.profile_id = auth.uid()));

create policy "portfolio_folder_slugs: owner read" on public.portfolio_folder_slugs for select using (
  exists (select 1 from public.creators c where c.id = creator_id and c.profile_id = auth.uid()));

-- Both sides must be the same creator's: nobody puts someone else's video in their folder.
create policy "portfolio_folder_items: owner" on public.portfolio_folder_items for all using (
  exists (select 1 from public.portfolio_folders f join public.creators c on c.id = f.creator_id
          where f.id = folder_id and c.profile_id = auth.uid()))
  with check (
  exists (select 1 from public.portfolio_folders f
          join public.creators c on c.id = f.creator_id
          join public.portfolio_items i on i.creator_id = f.creator_id
          where f.id = folder_id and i.id = portfolio_item_id and c.profile_id = auth.uid()));

create policy "portfolio_brands: owner read" on public.portfolio_brands for select using (
  exists (select 1 from public.creators c where c.id = creator_id and c.profile_id = auth.uid())
  or public.is_admin());
create policy "portfolio_brands: owner rename" on public.portfolio_brands for update using (
  exists (select 1 from public.creators c where c.id = creator_id and c.profile_id = auth.uid()))
  with check (
  exists (select 1 from public.creators c where c.id = creator_id and c.profile_id = auth.uid()));
create policy "portfolio_brands: owner delete" on public.portfolio_brands for delete using (
  exists (select 1 from public.creators c where c.id = creator_id and c.profile_id = auth.uid()));

create policy "portfolio_brand_items: owner" on public.portfolio_brand_items for all using (
  exists (select 1 from public.portfolio_brands b join public.creators c on c.id = b.creator_id
          where b.id = portfolio_brand_id and c.profile_id = auth.uid()))
  with check (
  exists (select 1 from public.portfolio_brands b
          join public.creators c on c.id = b.creator_id
          join public.portfolio_items i on i.creator_id = b.creator_id
          where b.id = portfolio_brand_id and i.id = portfolio_item_id and c.profile_id = auth.uid()));

revoke all on public.portfolio_folders, public.portfolio_folder_slugs, public.portfolio_folder_items,
  public.portfolio_brands, public.portfolio_brand_items from anon, authenticated;
grant select, delete on public.portfolio_folders to authenticated;
-- Never kind or slug: the first is ours, the second comes from the name.
grant insert (creator_id, name, description, position) on public.portfolio_folders to authenticated;
grant update (name, description, position) on public.portfolio_folders to authenticated;
grant select on public.portfolio_folder_slugs to authenticated;
grant select, insert, update, delete on public.portfolio_folder_items to authenticated;
-- Added by the server only, after the lookup.
grant select, delete on public.portfolio_brands to authenticated;
grant update (name) on public.portfolio_brands to authenticated;
grant select, insert, delete on public.portfolio_brand_items to authenticated;
