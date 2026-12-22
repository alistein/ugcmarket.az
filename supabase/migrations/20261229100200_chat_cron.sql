-- E-mails about unread chat messages (spec "UGCMarket Chat: v1", D9): who is due, and the job that asks.
--
-- 1. chat_emails_due: one row per person to e-mail now. 2. pg_cron, every 5 minutes, like the other jobs
-- (20261228100000): the same two Vault secrets, `app_url` and `cron_secret`. Without them it does nothing.

-- ── 1. Who is due ────────────────────────────────────────────────────────
-- A side is due when its oldest unseen message is 10 minutes old, and each of its people gets one e-mail
-- until that side opens the chat: an e-mail about anything after the side's seen mark means they were told.
-- Never: a closed chat (blocked, or the application declined), a message another e-mail tells about
-- (`email` false), the author, somebody who left the team or joined after the message, a blocked account,
-- the switch "Mesajlar" off, an address that bounced. Older than 3 days is left alone, so a job that
-- was down for a week does not come back with old news.
-- `p_sides`: the sides whose hours it is now (the app decides, Baku time).
create function public.chat_emails_due(p_sides text[], p_limit integer default 40)
returns table (
  chat_id uuid,
  side text,
  profile_id uuid,
  email text,
  locale text,
  -- The oldest unseen message: the claim in chat_notifications. It stays the same while more arrive,
  -- so two runs at once cannot both take it.
  first_id bigint,
  first_at timestamptz,
  -- The newest one: what the e-mail quotes.
  message_id bigint
)
language sql stable security definer set search_path = '' as $$
  select c.application_id, s.side, p.id, u.email::text, p.locale, x.first_id, x.first_at, x.last_id
  from public.chats c
  join public.applications a on a.id = c.application_id
  cross join lateral (
    values ('brand', c.brand_read_id), ('creator', c.creator_read_id)
  ) s (side, read_id)
  cross join lateral (
    select min(m.id) as first_id, min(m.created_at) as first_at, max(m.id) as last_id, max(m.created_at) as last_at
    from public.chat_messages m
    where m.chat_id = c.application_id and m.id > s.read_id and m.side <> s.side and m.email
  ) x
  cross join lateral (
    select b.profile_id, b.created_at as since from public.brand_members b
      where s.side = 'brand' and b.brand_id = c.brand_id
    union all
    select k.profile_id, null from public.creators k
      where s.side = 'creator' and k.id = c.creator_id
  ) who
  join public.profiles p on p.id = who.profile_id and p.status = 'active'
  join auth.users u on u.id = p.id
  where s.side = any (p_sides)
    and c.last_message_at > now() - interval '3 days'
    and c.blocked_at is null
    and a.result is distinct from 'declined'
    and x.first_at <= now() - interval '10 minutes'
    and x.last_at > now() - interval '3 days'
    and (who.since is null or x.last_at >= who.since)
    and coalesce(u.email, '') <> ''
    and not exists (
      select 1 from public.chat_notifications n
      where n.chat_id = c.application_id and n.profile_id = p.id and n.channel = 'email' and n.message_id > s.read_id)
    and not exists (
      select 1 from public.chat_messages m where m.id = x.last_id and m.sender_id = p.id)
    and case s.side
      when 'brand' then coalesce(
        (select f.chat_messages from public.brand_notification_prefs f where f.profile_id = p.id), true)
      else coalesce(
        (select f.chat_messages from public.creator_notification_prefs f where f.profile_id = p.id), true)
    end
    and not exists (
      select 1 from public.email_suppressions e where e.email = lower(u.email) and e.reason <> 'unsubscribed')
  order by x.first_at, x.first_id, p.id
  limit greatest(p_limit, 0);
$$;
revoke all on function public.chat_emails_due(text[], integer) from public, anon, authenticated;
grant execute on function public.chat_emails_due(text[], integer) to service_role;

-- Only the last days' chats are looked at.
create index chats_last_message_idx on public.chats (last_message_at desc);

-- ── 2. The job ───────────────────────────────────────────────────────────
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobid) from cron.job where jobname = 'chat-notifications';

select cron.schedule(
  'chat-notifications',
  '*/5 * * * *',
  $$
  select net.http_get(
    url := s.url || '/api/cron/chat-notifications',
    headers := jsonb_build_object('Authorization', 'Bearer ' || s.secret),
    timeout_milliseconds := 120000
  )
  from (
    select
      (select decrypted_secret from vault.decrypted_secrets where name = 'app_url') as url,
      (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret') as secret
  ) s
  where s.url is not null and s.secret is not null;
  $$
);
