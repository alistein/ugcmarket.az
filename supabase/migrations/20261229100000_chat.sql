-- Chat between brands and creators (spec "UGCMarket Chat: v1", wiki decisions/chat).
--
-- One chat per application. Only the brand opens it: by writing, accepting or declining. A declined
-- application's chat is read-only for both sides; a decline taken back opens it again, so "declined" is
-- never stored here, it is `applications.result`.
--
-- Every write goes through the functions below, called by the server (service role) after it checked who is
-- asking. They lock the chat's row, so the messages of one chat commit in the order of their ids: a client
-- that asks for "everything after id N" cannot miss one.
--
-- 1. Tables. 2. Reply clock. 3. Writes: chat_post, chat_result, chat_read, chat_report, chat_no_answer.
-- 4. RLS. 5. The e-mail switch. 6. Founders' push for a report. 7. Applications accepted before launch.

-- ── 1. Tables ────────────────────────────────────────────────────────────
create table public.chats (
  application_id uuid primary key references public.applications on delete cascade,
  brand_id uuid not null references public.brands on delete cascade,
  creator_id uuid not null references public.creators on delete cascade,
  created_at timestamptz not null default now(),
  -- What made it: the daily limit counts only 'message'.
  started_by text not null check (started_by in ('message', 'accepted', 'declined', 'backfill')),
  -- When the brand first wrote or accepted: from then on the creator may write (D3). Null: only declined so far.
  opened_at timestamptz,
  -- Somebody reported it and closed it (D13). For good, on both sides.
  blocked_at timestamptz,
  blocked_by text check (blocked_by in ('brand', 'creator')),
  last_message_at timestamptz not null default now(),
  -- The last message each side has had on screen; a brand: anyone on its team (D5, D15).
  brand_read_id bigint not null default 0,
  brand_read_at timestamptz,
  creator_read_id bigint not null default 0,
  creator_read_at timestamptz,
  -- Who has to answer, and since when: the first message still without a reply. Null: nobody.
  waiting_side text check (waiting_side in ('brand', 'creator')),
  waiting_since timestamptz,
  constraint chats_waiting check ((waiting_side is null) = (waiting_since is null))
);
create index chats_brand_idx on public.chats (brand_id, last_message_at desc);
create index chats_creator_idx on public.chats (creator_id, last_message_at desc);
create index chats_waiting_idx on public.chats (waiting_since) where waiting_side is not null;

create table public.chat_messages (
  id bigint generated always as identity primary key,
  chat_id uuid not null references public.chats on delete cascade,
  kind text not null check (kind in ('text', 'accepted', 'declined', 'video_request', 'video')),
  side text not null check (side in ('brand', 'creator')),
  -- Who wrote it. A brand's colleague: only the team may know (D5), so it is not granted below.
  sender_id uuid references public.profiles on delete set null,
  text text not null default '' check (char_length(text) <= 2000),
  -- False: another e-mail tells about it (the result e-mail, "the creator added a video").
  email boolean not null default true,
  -- The browser's id for this message: a retry after a lost answer does not write it twice.
  client_id uuid,
  -- Milliseconds, like the browser's dates: seen marks compare the two.
  created_at timestamptz(3) not null default clock_timestamp(),
  constraint chat_messages_text check (kind <> 'text' or btrim(text) <> '')
);
create index chat_messages_chat_idx on public.chat_messages (chat_id, id);
create unique index chat_messages_client_idx on public.chat_messages (chat_id, client_id) where client_id is not null;
create index chat_messages_sender_idx on public.chat_messages (sender_id, created_at desc) where kind = 'text';

-- A pair where one side closed a chat: the brand cannot open another one with that creator.
create table public.chat_blocks (
  brand_id uuid not null references public.brands on delete cascade,
  creator_id uuid not null references public.creators on delete cascade,
  blocked_by text not null check (blocked_by in ('brand', 'creator')),
  created_at timestamptz not null default now(),
  primary key (brand_id, creator_id)
);

-- Outlives the chat until it is closed: the copy is what the founders read (D13).
create table public.chat_reports (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid references public.chats on delete set null,
  brand_id uuid references public.brands on delete set null,
  creator_id uuid references public.creators on delete set null,
  -- Names at the time of the report, for when the account is gone.
  brand_name text not null,
  creator_name text not null,
  listing_title text,
  reporter_side text not null check (reporter_side in ('brand', 'creator')),
  reporter_id uuid references public.profiles on delete set null,
  reason text not null check (reason in ('abuse', 'spam', 'fraud', 'other')),
  blocked boolean not null default false,
  status text not null default 'open' check (status in ('open', 'closed')),
  -- The application's message, then the last 50 of the chat: [{ id, kind, side, text, created_at }], oldest first. Emptied when closed.
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  closed_by uuid references public.profiles on delete set null
);
create index chat_reports_open_idx on public.chat_reports (created_at desc) where status = 'open';

-- Finished waits: one row each time a side answers. Reply time is their median.
create table public.chat_replies (
  id bigint generated always as identity primary key,
  chat_id uuid not null references public.chats on delete cascade,
  side text not null check (side in ('brand', 'creator')),
  -- The brand's or the creator's id: whose reply time it is.
  owner_id uuid not null,
  waited_from timestamptz not null,
  replied_at timestamptz not null default now(),
  -- Counted only 09:00 to 20:00 Baku.
  minutes integer not null
);
create index chat_replies_owner_idx on public.chat_replies (owner_id, replied_at desc);
create index chat_replies_time_idx on public.chat_replies (replied_at desc);

-- What was sent to whom, so nothing goes twice. The insert is the claim.
create table public.chat_notifications (
  id bigint generated always as identity primary key,
  chat_id uuid not null references public.chats on delete cascade,
  profile_id uuid not null references public.profiles on delete cascade,
  channel text not null check (channel in ('email', 'push')),
  -- Push: the message. E-mail: the oldest unread one, so two runs at once cannot both claim it.
  message_id bigint not null references public.chat_messages on delete cascade,
  created_at timestamptz not null default now(),
  unique (chat_id, profile_id, channel, message_id)
);

-- A person's devices. Separate from the admin panel's push_subscriptions.
create table public.web_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  locale text not null default 'az' check (locale in ('az', 'ru', 'en')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index web_push_subscriptions_profile_idx on public.web_push_subscriptions (profile_id);

-- ── 2. Reply clock ───────────────────────────────────────────────────────
-- Minutes between two moments, 09:00 to 20:00 Baku only (nights do not count, D11).
create function public.chat_working_minutes(a timestamptz, b timestamptz) returns integer
language sql stable set search_path = '' as $$
  select coalesce(sum(
    extract(epoch from (least(b, day_end) - greatest(a, day_start))) / 60
  ), 0)::integer
  from (
    select
      (d + time '09:00') at time zone 'Asia/Baku' as day_start,
      (d + time '20:00') at time zone 'Asia/Baku' as day_end
    from generate_series(
      (a at time zone 'Asia/Baku')::date::timestamp,
      (b at time zone 'Asia/Baku')::date::timestamp,
      interval '1 day'
    ) d
  ) days
  where day_end > a and day_start < b;
$$;

-- Median over the last 30 days, and how many different chats were answered (shown publicly from 5).
create function public.chat_reply_stats(owners uuid[])
returns table (owner_id uuid, chats integer, minutes integer)
language sql stable security definer set search_path = '' as $$
  select r.owner_id,
         count(distinct r.chat_id)::integer,
         (percentile_cont(0.5) within group (order by r.minutes))::integer
  from public.chat_replies r
  where r.owner_id = any (owners) and r.replied_at > now() - interval '30 days'
  group by r.owner_id;
$$;

-- ── 3. Writes ────────────────────────────────────────────────────────────
-- Adds one row and moves the chat's marks with it. Internal: the caller holds the chat's lock.
create function public.chat_append(
  c public.chats, p_side text, p_sender uuid, p_kind text, p_text text, p_email boolean, p_client uuid default null,
  p_seen bigint default null
) returns public.chat_messages
language plpgsql security definer set search_path = '' as $$
declare
  m public.chat_messages;
  other text := case p_side when 'brand' then 'creator' else 'brand' end;
  -- Typed by a person now. The words that come with a result (no e-mail of their own) are not: accepting is
  -- neither reading the chat nor answering what the creator asked in it.
  typed boolean := p_kind = 'text' and p_email;
  -- Whoever writes has read what is above, unless the other side wrote something the writer's screen did not
  -- have yet (`p_seen`: its last message). A message that waited for a connection must not mark that as seen.
  saw boolean := typed and (p_seen is null or not exists (
    select 1 from public.chat_messages x
    where x.chat_id = c.application_id and x.side <> p_side
      and x.id > greatest(p_seen, case p_side when 'brand' then c.brand_read_id else c.creator_read_id end)));
begin
  insert into public.chat_messages (chat_id, side, sender_id, kind, text, email, client_id)
  values (c.application_id, p_side, p_sender, p_kind, coalesce(p_text, ''), p_email, p_client)
  returning * into m;

  -- An answer to somebody who was waiting: words, or the video link.
  if c.waiting_side = p_side and (typed or p_kind = 'video') then
    insert into public.chat_replies (chat_id, side, owner_id, waited_from, replied_at, minutes)
    values (c.application_id, p_side, case p_side when 'brand' then c.brand_id else c.creator_id end,
            c.waiting_since, m.created_at, public.chat_working_minutes(c.waiting_since, m.created_at));
  end if;

  update public.chats set
    last_message_at = m.created_at,
    -- 'video': accepted before the chat existed, and the creator brings it to life with the link.
    opened_at = case when (p_side = 'brand' and p_kind in ('text', 'accepted', 'video_request')) or p_kind = 'video'
                     then coalesce(opened_at, m.created_at) else opened_at end,
    brand_read_id = case when p_side = 'brand' and saw then m.id else brand_read_id end,
    brand_read_at = case when p_side = 'brand' and saw then m.created_at else brand_read_at end,
    creator_read_id = case when p_side = 'creator' and saw then m.id else creator_read_id end,
    creator_read_at = case when p_side = 'creator' and saw then m.created_at else creator_read_at end,
    waiting_side = case
      when p_kind = 'text' and not typed and waiting_side = p_side then waiting_side
      when p_kind in ('text', 'video_request') then other
      when p_kind = 'video' and waiting_side = p_side then null
      when p_kind = 'declined' then null
      else waiting_side end,
    waiting_since = case
      when p_kind = 'text' and not typed and waiting_side = p_side then waiting_since
      -- Already waiting for the same side: from its first unanswered message.
      when p_kind in ('text', 'video_request')
        then case when waiting_side = other then waiting_since else m.created_at end
      when p_kind = 'video' and waiting_side = p_side then null
      when p_kind = 'declined' then null
      else waiting_since end
  where application_id = c.application_id;
  return m;
end;
$$;

-- Locks the application's chat, making it first if asked. No row: null.
create function public.chat_lock(p_application uuid, p_start text default null) returns public.chats
language plpgsql security definer set search_path = '' as $$
declare
  c public.chats;
begin
  if p_start is not null then
    insert into public.chats (application_id, brand_id, creator_id, started_by)
    select a.id, l.brand_id, a.creator_id, p_start
    from public.applications a join public.campaigns l on l.id = a.campaign_id
    where a.id = p_application
    on conflict (application_id) do nothing;
  end if;
  select * into c from public.chats where application_id = p_application for update;
  return c;
end;
$$;

-- A person's message (kind 'text'), the brand's request for the video link, or "the video was added".
-- Refusals, as the exception's message: chat_closed (declined or blocked), chat_waiting (the brand has not
-- opened it), chat_too_fast (20 a minute per person), chat_too_many (50 new chats a day per brand),
-- chat_asked (a video request in the last 24 hours, or the video is there).
create function public.chat_post(
  p_application uuid, p_side text, p_sender uuid, p_kind text, p_text text default '', p_client uuid default null,
  p_seen bigint default null
) returns public.chat_messages
language plpgsql security definer set search_path = '' as $$
declare
  c public.chats;
  m public.chat_messages;
  app record;
begin
  -- The application's row first, so a decline cannot land between the check and the write.
  select a.id, a.result, a.creator_id, l.brand_id into app
  from public.applications a join public.campaigns l on l.id = a.campaign_id
  where a.id = p_application for share of a;
  if not found then raise exception 'chat_not_found'; end if;

  if p_client is not null then
    select * into m from public.chat_messages
    where chat_id = p_application and client_id = p_client and side = p_side;
    if found then return m; end if;
  end if;

  if app.result = 'declined' then raise exception 'chat_closed'; end if;

  if p_kind = 'text' and (
    select count(*) from public.chat_messages
    where sender_id = p_sender and kind = 'text' and email and created_at > now() - interval '1 minute'
  ) >= 20 then
    raise exception 'chat_too_fast';
  end if;

  c := public.chat_lock(p_application);
  if c.application_id is null then
    if p_side = 'creator' and p_kind <> 'video' then raise exception 'chat_waiting'; end if;
    if exists (select 1 from public.chat_blocks b
               where b.brand_id = app.brand_id and b.creator_id = app.creator_id) then
      raise exception 'chat_closed';
    end if;
    if p_kind = 'text' then
      -- One at a time per brand, so two colleagues cannot pass the limit together.
      perform pg_advisory_xact_lock(hashtextextended('chat_new:' || app.brand_id, 0));
      if (select count(*) from public.chats
          where brand_id = app.brand_id and started_by = 'message'
            and created_at > now() - interval '1 day') >= 50 then
        raise exception 'chat_too_many';
      end if;
    end if;
    c := public.chat_lock(p_application, case when p_kind = 'text' then 'message' else 'accepted' end);
  end if;

  if c.blocked_at is not null then raise exception 'chat_closed'; end if;
  if p_kind = 'text' and p_side = 'creator' and c.opened_at is null then raise exception 'chat_waiting'; end if;
  if p_kind = 'video_request' then
    if app.result is distinct from 'accepted'
       or exists (select 1 from public.post_submissions p where p.application_id = p_application)
       or exists (select 1 from public.chat_messages r
                  where r.chat_id = p_application and r.kind = 'video_request'
                    and r.created_at > now() - interval '24 hours') then
      raise exception 'chat_asked';
    end if;
  end if;

  -- The brand already gets the "video added" e-mail.
  return public.chat_append(c, p_side, p_sender, p_kind, btrim(p_text), p_kind <> 'video', p_client, p_seen);
end;
$$;

-- The brand's decision, in the chat: the note, then the words that go with it (accepted: the automatic
-- message; declined: the brand's note, if any). `p_start` false (a listing closed and the rest declined):
-- only a chat that is there already gets it. The same result twice in a row writes no second note.
-- No e-mail: the result has its own. Returns the note, or nothing.
create function public.chat_result(
  p_application uuid, p_result text, p_sender uuid, p_text text default '', p_start boolean default true
) returns setof public.chat_messages
language plpgsql security definer set search_path = '' as $$
declare
  c public.chats;
  m public.chat_messages;
  last_kind text;
  was_opened timestamptz;
begin
  if p_result not in ('accepted', 'declined') then raise exception 'chat_bad_result'; end if;
  c := public.chat_lock(p_application);
  if c.application_id is null then
    if not p_start or exists (
      select 1 from public.applications a
      join public.campaigns l on l.id = a.campaign_id
      join public.chat_blocks b on b.brand_id = l.brand_id and b.creator_id = a.creator_id
      where a.id = p_application
    ) then return; end if;
    c := public.chat_lock(p_application, p_result);
    if c.application_id is null then return; end if;
  end if;
  if c.blocked_at is not null then return; end if;
  select kind into last_kind from public.chat_messages
    where chat_id = p_application and kind in ('accepted', 'declined') order by id desc limit 1;
  if last_kind = p_result then
    -- Declined, taken back, declined again: the note is there already, new words are not.
    if p_result = 'declined' and btrim(coalesce(p_text, '')) <> '' and btrim(p_text) is distinct from (
      select x.text from public.chat_messages x
      where x.chat_id = p_application and x.side = 'brand' and x.kind = 'text' order by x.id desc limit 1
    ) then
      perform public.chat_append(c, 'brand', p_sender, 'text', btrim(p_text), false);
      update public.chats set waiting_side = null, waiting_since = null, opened_at = c.opened_at
        where application_id = p_application;
    end if;
    return;
  end if;
  was_opened := c.opened_at;

  m := public.chat_append(c, 'brand', p_sender, p_result, '', false);
  return next m;
  if btrim(coalesce(p_text, '')) <> '' then
    select * into c from public.chats where application_id = p_application;
    perform public.chat_append(c, 'brand', p_sender, 'text', btrim(p_text), false);
    -- A decline and its note open nothing (the brand may take it back later), and nobody has to answer.
    if p_result = 'declined' then
      update public.chats set waiting_side = null, waiting_since = null, opened_at = was_opened
        where application_id = p_application;
    end if;
  end if;
end;
$$;

-- The chat is on screen, up to this message. Never moves back. Returns whether anything changed.
create function public.chat_read(p_application uuid, p_side text, p_up_to bigint) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  m public.chat_messages;
begin
  select * into m from public.chat_messages where chat_id = p_application and id <= p_up_to order by id desc limit 1;
  if not found then return false; end if;
  if p_side = 'brand' then
    update public.chats set brand_read_id = m.id, brand_read_at = m.created_at
      where application_id = p_application and brand_read_id < m.id;
  else
    update public.chats set creator_read_id = m.id, creator_read_at = m.created_at
      where application_id = p_application and creator_read_id < m.id;
  end if;
  return found;
end;
$$;

-- A report, with the copy the founders read. `p_block` closes the chat for both sides.
-- An open report by the same side is kept: a second one only adds the block.
create function public.chat_report(
  p_application uuid, p_side text, p_reporter uuid, p_reason text, p_block boolean
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  c public.chats;
  report uuid;
begin
  c := public.chat_lock(p_application);
  if c.application_id is null then raise exception 'chat_not_found'; end if;
  if p_block and c.blocked_at is null then
    update public.chats set blocked_at = now(), blocked_by = p_side, waiting_side = null, waiting_since = null
      where application_id = p_application;
    insert into public.chat_blocks (brand_id, creator_id, blocked_by) values (c.brand_id, c.creator_id, p_side)
      on conflict do nothing;
  end if;
  select id into report from public.chat_reports
    where chat_id = p_application and reporter_side = p_side and status = 'open';
  if found then
    if p_block then update public.chat_reports set blocked = true where id = report; end if;
    return report;
  end if;
  insert into public.chat_reports
    (chat_id, brand_id, creator_id, brand_name, creator_name, listing_title, reporter_side, reporter_id, reason, blocked, messages)
  select p_application, c.brand_id, c.creator_id, b.name, k.display_name, l.title, p_side, p_reporter, p_reason, p_block,
    -- What the creator wrote when applying is in the chat too, so it is in the copy (id 0).
    case when btrim(coalesce(a.message, '')) <> '' then jsonb_build_array(jsonb_build_object(
      'id', 0, 'kind', 'text', 'side', 'creator', 'text', a.message, 'created_at', a.created_at))
      else '[]'::jsonb end
    || coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id, 'kind', x.kind, 'side', x.side, 'text', x.text,
                                          'created_at', x.created_at) order by x.id)
      from (select * from public.chat_messages where chat_id = p_application order by id desc limit 50) x
    ), '[]'::jsonb)
  from public.applications a
  join public.campaigns l on l.id = a.campaign_id
  join public.brands b on b.id = c.brand_id
  join public.creators k on k.id = c.creator_id
  where a.id = p_application
  returning id into report;
  return report;
end;
$$;

-- An admin: the last message needs no answer ("thank you"). It leaves the waiting list until the next one.
create function public.chat_no_answer(p_application uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.chats set waiting_side = null, waiting_since = null
    where application_id = p_application and waiting_side is not null;
  return found;
end;
$$;

-- ── 4. RLS ───────────────────────────────────────────────────────────────
-- The two sides read; nobody but the server writes.
alter table public.chats enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_blocks enable row level security;
alter table public.chat_reports enable row level security;
alter table public.chat_replies enable row level security;
alter table public.chat_notifications enable row level security;
alter table public.web_push_subscriptions enable row level security;

create policy "chats: the two sides read" on public.chats for select using (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'active')
  and (public.is_brand_member(brand_id)
    or exists (select 1 from public.creators c where c.id = creator_id and c.profile_id = auth.uid())));
create policy "chat_messages: the two sides read" on public.chat_messages for select using (
  exists (select 1 from public.chats c where c.application_id = chat_id));

revoke all on public.chats, public.chat_messages, public.chat_blocks, public.chat_reports, public.chat_replies,
  public.chat_notifications, public.web_push_subscriptions from anon, authenticated;
grant select (application_id, brand_id, creator_id, created_at, opened_at, blocked_at, last_message_at,
  brand_read_id, brand_read_at, creator_read_id, creator_read_at) on public.chats to authenticated;
-- Without sender_id: the creator must not learn which colleague wrote. The server adds names for the team.
grant select (id, chat_id, kind, side, text, created_at) on public.chat_messages to authenticated;

do $$
declare
  f text;
begin
  foreach f in array array[
    'chat_working_minutes(timestamptz, timestamptz)',
    'chat_reply_stats(uuid[])',
    'chat_append(public.chats, text, uuid, text, text, boolean, uuid, bigint)',
    'chat_lock(uuid, text)',
    'chat_post(uuid, text, uuid, text, text, uuid, bigint)',
    'chat_result(uuid, text, uuid, text, boolean)',
    'chat_read(uuid, text, bigint)',
    'chat_report(uuid, text, uuid, text, boolean)',
    'chat_no_answer(uuid)'
  ] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
    execute 'grant execute on function public.' || f || ' to service_role';
  end loop;
end;
$$;

-- ── 5. The e-mail switch, "Mesajlar" ─────────────────────────────────────
alter table public.brand_notification_prefs add column chat_messages boolean not null default true;
alter table public.creator_notification_prefs add column chat_messages boolean not null default true;
grant select (chat_messages), insert (chat_messages), update (chat_messages)
  on public.brand_notification_prefs to authenticated;
grant select (chat_messages), insert (chat_messages), update (chat_messages)
  on public.creator_notification_prefs to authenticated;

-- ── 6. A new report: push to the founders (the admin panel's outbox) ─────
create function public.push_on_chat_report() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.push_events (type, target_id, payload) values (
    'chat.reported', new.id,
    jsonb_build_object('brand', new.brand_name, 'creator', new.creator_name, 'by', new.reporter_side, 'reason', new.reason));
  return new;
exception when others then
  -- A push must never block a report.
  return new;
end;
$$;
revoke all on function public.push_on_chat_report() from public, anon, authenticated;
create trigger chat_reports_push after insert on public.chat_reports
  for each row execute function public.push_on_chat_report();

-- ── 7. Accepted in the last 30 days: a chat with its note, and no e-mail ──
insert into public.chats (application_id, brand_id, creator_id, started_by, created_at, opened_at, last_message_at)
  select a.id, l.brand_id, a.creator_id, 'backfill', a.result_at, a.result_at, a.result_at
  from public.applications a join public.campaigns l on l.id = a.campaign_id
  where a.result = 'accepted' and a.result_at > now() - interval '30 days';
insert into public.chat_messages (chat_id, side, kind, email, created_at)
  select x.chat_id, x.side, x.kind, false, x.at from (
    select c.application_id as chat_id, 'brand' as side, 'accepted' as kind, c.opened_at as at from public.chats c
    union all
    select c.application_id, 'creator', 'video', greatest(p.created_at, c.opened_at)
    from public.chats c join public.post_submissions p on p.application_id = c.application_id
  ) x order by x.at, x.kind;
-- Both sides know all of this already: nothing starts as unread.
update public.chats c set
  last_message_at = m.at, brand_read_id = m.id, brand_read_at = m.at, creator_read_id = m.id, creator_read_at = m.at
  from (select chat_id, max(id) as id, max(created_at) as at from public.chat_messages group by chat_id) m
  where m.chat_id = c.application_id;
