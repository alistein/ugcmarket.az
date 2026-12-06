-- People are not brands (wiki decisions/brand-dashboard, "People and the brand", 2026-12-07).
-- A brand is an entity; the people who work in it are members (brand_members). Each person now has
-- their own name, shown in the team list, the dashboard sidebar and their settings. Optional: older
-- accounts have none until they add it (screens fall back to the e-mail).
alter table public.profiles
  add column full_name text check (full_name is null or char_length(full_name) between 1 and 80);

-- Users may change their own name, like their language (the "update own" policy limits it to their row).
grant update (locale, full_name) on public.profiles to authenticated;
