-- Public brand pages (/brands/<slug>) for search engines (wiki decisions/seo, D3).
--
-- Like listing slugs: set once from the brand's name, never changed afterwards, so links and
-- search results keep working when a brand renames itself. Written by the trigger only (not in
-- the column grants). The page only shows brands that are public anyway (approved, or with a
-- published listing: the existing read policies).

alter table public.brands add column slug text unique
  check (slug is null or slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

-- A slug no other brand uses: "name", then "name-2", "name-3"…
create function public.unique_brand_slug(t text, self uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  base text := coalesce(public.slugify(t), 'brend');
  candidate text := base;
  n int := 1;
begin
  -- "me" is taken by the API route /api/brands/me.
  while candidate = 'me' or exists (select 1 from public.brands where slug = candidate and id <> self) loop
    n := n + 1;
    candidate := base || '-' || n;
  end loop;
  return candidate;
end
$$;

revoke execute on function public.unique_brand_slug(text, uuid) from public, anon, authenticated;

create function public.set_brand_slug() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.slug is null and coalesce(new.name, '') <> '' then
    new.slug := public.unique_brand_slug(new.name, new.id);
  end if;
  return new;
end
$$;

create trigger brands_slug before insert or update on public.brands
  for each row execute function public.set_brand_slug();

-- Backfill, oldest first so the first brand keeps the plain name.
do $$
declare r record;
begin
  for r in select id, name from public.brands where slug is null order by created_at loop
    update public.brands set slug = public.unique_brand_slug(r.name, r.id) where id = r.id;
  end loop;
end
$$;
