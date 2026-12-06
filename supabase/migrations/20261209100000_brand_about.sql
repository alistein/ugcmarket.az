-- Brand dashboard, phase 2 (wiki decisions/brand-dashboard, D10): a short public text about the brand.
-- Optional, 300 characters, shown on /brands/<slug>. Written by the owner like name and category.

alter table public.brands add column about text
  check (about is null or char_length(about) <= 300);

grant insert (about) on public.brands to authenticated;
grant update (about) on public.brands to authenticated;
