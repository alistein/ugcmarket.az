-- Two ways out of a wrong start (sign-in audit, 2026-12-23):
--
-- 1. change_my_role(): a person who picked the wrong role can switch between brand and creator while the
--    account is still empty (no creator profile, no brand, no team). set_my_role() stays "once".
-- 2. my_brand_invites() / accept_my_brand_invite(): an account with a live team invite for its own,
--    proven e-mail address can join without the link from the invite e-mail. Links are stored only as
--    hashes, so the person arriving without one (a code, Google) had no way back to the invite.

-- ── Role must match what is being created ──────────────────────────────────
-- The insert policies read the role without locking it, so a role change running at the same moment could
-- leave a creator profile on a brand account. The share lock below makes the two wait for each other:
-- whichever comes second sees the first one's result. Only a person's own insert is checked; the service
-- role (admin panel) is not affected.
create function public.guard_role_on_join() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  account_role public.user_role;
begin
  if auth.uid() is null or new.profile_id <> auth.uid() then
    return new;
  end if;
  select p.role into account_role from public.profiles p where p.id = new.profile_id for share;
  if account_role::text is distinct from tg_argv[0] then
    if tg_table_name = 'brand_members' then
      raise exception 'invite_other_role' using errcode = 'P0001';
    end if;
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return new;
end $$;
revoke execute on function public.guard_role_on_join() from public, anon, authenticated;

create trigger creators_guard_role before insert on public.creators
  for each row execute function public.guard_role_on_join('creator');
create trigger brands_guard_role before insert on public.brands
  for each row execute function public.guard_role_on_join('brand');
create trigger brand_members_guard_role before insert on public.brand_members
  for each row execute function public.guard_role_on_join('brand');

-- ── Changing the role of an empty account ──────────────────────────────────
create function public.change_my_role(new_role public.user_role) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles;
begin
  if auth.uid() is null then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  if new_role is null or new_role not in ('brand', 'creator') then
    raise exception 'invalid_role' using errcode = '22023';
  end if;
  -- Held until commit: see guard_role_on_join().
  select * into me from public.profiles where id = auth.uid() for update;
  -- No role yet is set_my_role()'s job.
  if not found or me.status <> 'active' or me.role is null or me.role not in ('brand', 'creator') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if me.role = new_role then
    return;
  end if;
  if exists (select 1 from public.creators c where c.profile_id = me.id)
     or exists (select 1 from public.brands b where b.profile_id = me.id)
     or exists (select 1 from public.brand_members m where m.profile_id = me.id) then
    raise exception 'role_in_use' using errcode = 'P0001';
  end if;
  update public.profiles set role = new_role where id = me.id;
end $$;
revoke execute on function public.change_my_role(public.user_role) from public, anon;
grant execute on function public.change_my_role(public.user_role) to authenticated;

-- ── Invites for the signed-in, proven e-mail ───────────────────────────────
-- The address of the signed-in account, only when its owner proved it: a confirmation e-mail was sent and
-- then confirmed, or Google/Apple vouches for the same address. `email_confirmed_at` alone is not proof:
-- accounts made while confirmations were switched off have it without ever opening the inbox.
create function public.my_proven_email() returns text
language sql stable security definer set search_path = '' as $$
  select lower(u.email)
  from auth.users u
  where u.id = auth.uid()
    and u.email_confirmed_at is not null
    and (
      (u.confirmation_sent_at is not null and u.email_confirmed_at >= u.confirmation_sent_at)
      or exists (
        select 1 from auth.identities i
        where i.user_id = u.id
          and i.provider in ('google', 'apple')
          and lower(i.identity_data ->> 'email') = lower(u.email)
          and i.identity_data ->> 'email_verified' = 'true'
      )
    )
$$;
revoke execute on function public.my_proven_email() from public, anon, authenticated;

-- Live invites the account could accept right now (the same rules as accept_brand_invite).
create function public.my_brand_invites()
returns table (id uuid, brand_name text, logo_url text, role text)
language sql stable security definer set search_path = '' as $$
  select i.id, b.name, b.logo_url, i.role
  from public.brand_invites i
  join public.brands b on b.id = i.brand_id
  join public.profiles p on p.id = auth.uid()
  where i.email = public.my_proven_email()
    and i.accepted_at is null and i.revoked_at is null and i.expires_at >= now()
    and p.status = 'active' and (p.role is null or p.role = 'brand')
    and not exists (select 1 from public.brand_members m where m.profile_id = p.id)
    and (select count(*) from public.brand_members m where m.brand_id = i.brand_id) < 10
  order by i.created_at desc
$$;
revoke execute on function public.my_brand_invites() from public, anon;
grant execute on function public.my_brand_invites() to authenticated;

-- Accepts one of them by id. Every rule stays in accept_brand_invite(): this only finds the invite for the
-- proven address, so someone else's id looks the same as one that does not exist.
create function public.accept_my_brand_invite(invite uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  h text;
begin
  if auth.uid() is null then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  select i.token_hash into h
  from public.brand_invites i
  where i.id = invite and i.email = public.my_proven_email();
  if h is null then
    raise exception 'invite_not_found' using errcode = 'P0001';
  end if;
  return public.accept_brand_invite(h);
end $$;
revoke execute on function public.accept_my_brand_invite(uuid) from public, anon;
grant execute on function public.accept_my_brand_invite(uuid) to authenticated;
