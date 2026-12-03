-- Instagram profile prefill: the account lookup also reads the bio and profile photo, and fills a
-- creator's EMPTY avatar and bio with them (on sign-up, and once for existing creators).
-- Instagram photo links expire, so the server copies the photo into our own public bucket.

-- Shared copies, one per account (key = network + handle). Written by the service role only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('social-avatars', 'social-avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Checked bio and photo (our storage URL). Not granted to anon/authenticated: service role only.
alter table public.creator_social_stats
  add column if not exists bio text,
  add column if not exists avatar_url text;

-- Which profile values came from a network, e.g. {"avatar": "instagram", "bio": "instagram"}.
-- Written by the server only (not in the authenticated insert/update grants).
alter table public.creators add column if not exists prefilled_from jsonb;
