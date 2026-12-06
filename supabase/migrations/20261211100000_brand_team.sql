-- Brand dashboard, phase 4 (wiki decisions/brand-dashboard): a brand is a team, not one account.
--
-- Until now `brands.profile_id = auth.uid()` was the only ownership check (RLS and services).
-- Now `brand_members` says who works in a brand and with which role (owner, member), and every policy
-- asks `is_brand_member()`. `brands.profile_id` stays: it is the main owner (always an owner in
-- `brand_members`), the admin panel keeps reading it, and it moves when that owner leaves.
-- One user belongs to one brand (D5): `profile_id` is unique.

-- ── Members ────────────────────────────────────────────────────────────────
create table public.brand_members (
  brand_id uuid not null references public.brands on delete cascade,
  profile_id uuid not null unique references public.profiles on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  invited_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  primary key (brand_id, profile_id)
);
create index brand_members_brand_idx on public.brand_members (brand_id);

insert into public.brand_members (brand_id, profile_id, role, created_at)
select id, profile_id, 'owner', created_at from public.brands;

-- Whoever creates a brand is its first owner.
create function public.brand_owner_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.brand_members (brand_id, profile_id, role) values (new.id, new.profile_id, 'owner');
  return new;
end $$;
create trigger brands_owner_member after insert on public.brands
  for each row execute function public.brand_owner_member();

-- Security definer: policies on brand_members itself and on every brand table call it, so it must not
-- go through RLS again. Returns false without a session.
create function public.is_brand_member(b uuid, min_role text default 'member') returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.brand_members m
    where m.brand_id = b and m.profile_id = auth.uid()
      and (min_role <> 'owner' or m.role = 'owner')
  )
$$;
revoke execute on function public.is_brand_member(uuid, text) from public;
grant execute on function public.is_brand_member(uuid, text) to anon, authenticated;

alter table public.brand_members enable row level security;
create policy "brand_members: team read" on public.brand_members for select
  using (public.is_brand_member(brand_id) or public.is_admin());
create policy "brand_members: owner changes role" on public.brand_members for update
  using (public.is_brand_member(brand_id, 'owner'))
  with check (public.is_brand_member(brand_id, 'owner'));
create policy "brand_members: owner removes, member leaves" on public.brand_members for delete
  using (public.is_brand_member(brand_id, 'owner') or profile_id = auth.uid());

-- Rows are added only by the trigger above and by accept_brand_invite().
revoke all on public.brand_members from anon, authenticated;
grant select, delete on public.brand_members to authenticated;
grant update (role) on public.brand_members to authenticated;

-- ── Invites ────────────────────────────────────────────────────────────────
-- The link carries a random token; only its SHA-256 is stored. Valid for 7 days.
create table public.brand_invites (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands on delete cascade,
  email text not null check (email = lower(email) and char_length(email) <= 254),
  role text not null default 'member' check (role in ('owner', 'member')),
  token_hash text not null unique,
  invited_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz
);
create index brand_invites_brand_idx on public.brand_invites (brand_id);

alter table public.brand_invites enable row level security;
create policy "brand_invites: team read" on public.brand_invites for select
  using (public.is_brand_member(brand_id) or public.is_admin());
create policy "brand_invites: owner insert" on public.brand_invites for insert
  with check (public.is_brand_member(brand_id, 'owner') and invited_by = auth.uid());
create policy "brand_invites: owner update" on public.brand_invites for update
  using (public.is_brand_member(brand_id, 'owner'))
  with check (public.is_brand_member(brand_id, 'owner'));

revoke all on public.brand_invites from anon, authenticated;
grant select on public.brand_invites to authenticated;
grant insert (brand_id, email, role, token_hash, invited_by, expires_at) on public.brand_invites to authenticated;
grant update (token_hash, expires_at, revoked_at) on public.brand_invites to authenticated;

-- What the invite page shows before anyone signs in: the brand and the state of the link.
create function public.brand_invite_preview(h text)
returns table (brand_name text, logo_url text, email text, role text, state text)
language sql stable security definer set search_path = '' as $$
  select b.name, b.logo_url, i.email, i.role,
         case when i.accepted_at is not null then 'accepted'
              when i.revoked_at is not null then 'revoked'
              when i.expires_at < now() then 'expired'
              else 'valid' end
  from public.brand_invites i join public.brands b on b.id = i.brand_id
  where i.token_hash = h
$$;
revoke execute on function public.brand_invite_preview(text) from public;
grant execute on function public.brand_invite_preview(text) to anon, authenticated;

-- Joining a brand. The signed-in e-mail must be the invited one; an account that is a creator or
-- already works in a brand cannot join (D5). Sets the account's role when it has none yet, so an
-- invited coworker skips "create a brand" in onboarding.
create function public.accept_brand_invite(h text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  inv public.brand_invites;
  me public.profiles;
  mail text;
begin
  if auth.uid() is null then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  select * into inv from public.brand_invites where token_hash = h for update;
  if not found then
    raise exception 'invite_not_found' using errcode = 'P0001';
  end if;
  if inv.accepted_at is not null or inv.revoked_at is not null or inv.expires_at < now() then
    raise exception 'invite_expired' using errcode = 'P0001';
  end if;
  select u.email into mail from auth.users u where u.id = auth.uid();
  if mail is null or lower(mail) <> inv.email then
    raise exception 'invite_wrong_email' using errcode = 'P0001';
  end if;
  select * into me from public.profiles where id = auth.uid();
  if me.status <> 'active' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if me.role is not null and me.role <> 'brand' then
    raise exception 'invite_other_role' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.brand_members m where m.profile_id = auth.uid()) then
    raise exception 'invite_has_brand' using errcode = 'P0001';
  end if;
  if (select count(*) from public.brand_members m where m.brand_id = inv.brand_id) >= 10 then
    raise exception 'team_full' using errcode = 'P0001';
  end if;
  if me.role is null then
    update public.profiles set role = 'brand' where id = auth.uid();
  end if;
  insert into public.brand_members (brand_id, profile_id, role, invited_by)
  values (inv.brand_id, auth.uid(), inv.role, inv.invited_by);
  update public.brand_invites set accepted_at = now() where id = inv.id;
  return inv.brand_id;
end $$;
revoke execute on function public.accept_brand_invite(text) from public, anon;
grant execute on function public.accept_brand_invite(text) to authenticated;

-- ── Policies: the owner check becomes a team check ─────────────────────────
-- brands. `profile_id = auth.uid()` stays in the read policy: `insert ... returning` reads the new row
-- before the trigger above has added its owner.
drop policy "brands: public read approved" on public.brands;
create policy "brands: public read approved" on public.brands for select
  using (review_status = 'approved' or profile_id = auth.uid() or public.is_brand_member(id) or public.is_admin());
drop policy "brands: owner update" on public.brands;
create policy "brands: owner update" on public.brands for update
  using (public.is_brand_member(id, 'owner'));

-- brand contacts: the team reads them, owners change them.
drop policy "brand_contacts: owner" on public.brand_contacts;
create policy "brand_contacts: team read" on public.brand_contacts for select
  using (public.is_brand_member(brand_id));
create policy "brand_contacts: owner insert" on public.brand_contacts for insert
  with check (public.is_brand_member(brand_id, 'owner'));
create policy "brand_contacts: owner update" on public.brand_contacts for update
  using (public.is_brand_member(brand_id, 'owner'))
  with check (public.is_brand_member(brand_id, 'owner'));

-- listings: every member manages them.
drop policy "campaigns: public read published" on public.campaigns;
create policy "campaigns: public read published" on public.campaigns for select using (
  status = 'published' or public.is_brand_member(brand_id) or public.is_admin());
drop policy "campaigns: owner insert" on public.campaigns;
create policy "campaigns: owner insert" on public.campaigns for insert
  with check (public.is_brand_member(brand_id));
drop policy "campaigns: owner update" on public.campaigns;
create policy "campaigns: owner update" on public.campaigns for update
  using (public.is_brand_member(brand_id));

-- applications and posts.
drop policy "applications: read" on public.applications;
create policy "applications: read" on public.applications for select using (
  exists (select 1 from public.creators c where c.id = creator_id and c.profile_id = auth.uid())
  or exists (select 1 from public.campaigns k where k.id = campaign_id and public.is_brand_member(k.brand_id))
  or public.is_admin());

drop policy "posts: read" on public.post_submissions;
create policy "posts: read" on public.post_submissions for select using (
  exists (select 1 from public.applications a
          join public.creators c on c.id = a.creator_id
          join public.campaigns k on k.id = a.campaign_id
          where a.id = application_id
            and (c.profile_id = auth.uid() or public.is_brand_member(k.brand_id)))
  or public.is_admin());
drop policy "posts: brand confirm" on public.post_submissions;
create policy "posts: brand confirm" on public.post_submissions for update using (
  exists (select 1 from public.applications a
          join public.campaigns k on k.id = a.campaign_id
          where a.id = application_id and public.is_brand_member(k.brand_id)));

drop policy "campaign_daily_views: owner read" on public.campaign_daily_views;
create policy "campaign_daily_views: owner read" on public.campaign_daily_views for select using (
  exists (select 1 from public.campaigns k where k.id = campaign_id and public.is_brand_member(k.brand_id))
  or public.is_admin());

-- The two helpers behind "creators: read ... my applicant" and application_reviews.
create or replace function public.creator_applied_to_my_brand(cr uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.applications a
    join public.campaigns k on k.id = a.campaign_id
    join public.brand_members m on m.brand_id = k.brand_id
    where a.creator_id = cr and m.profile_id = auth.uid()
  )
$$;

create or replace function public.application_is_my_brands(app uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.applications a
    join public.campaigns k on k.id = a.campaign_id
    join public.brand_members m on m.brand_id = k.brand_id
    where a.id = app and m.profile_id = auth.uid()
  )
$$;
