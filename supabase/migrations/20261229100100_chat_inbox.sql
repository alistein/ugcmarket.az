-- The chat list and the top of one chat, in one read (services/chats.ts). Without it the server would need
-- every message of every chat to know the last one and count the unread.
--
-- Service role only: the server passes the brand or creator the signed-in person belongs to. The names of the
-- brand's team are filled only for the brand's side.

-- `p_application` null: the newest `p_limit` chats of `p_owner`. Set: that application only, for the brand also
-- when it has no chat yet (`chat_exists` false).
create function public.chat_inbox(
  p_side text, p_owner uuid, p_application uuid default null, p_limit integer default 500
) returns table (
  application_id uuid,
  chat_exists boolean,
  opened boolean,
  closed boolean,
  applied_at timestamptz,
  applied_text text,
  bid_amount numeric,
  result text,
  post_url text,
  campaign_id uuid,
  title text,
  compensation_type text,
  compensation_value numeric,
  currency text,
  gift_type text,
  deliverables jsonb,
  deadline date,
  name text,
  avatar_url text,
  instagram text,
  reply_chats integer,
  reply_minutes integer,
  other_read_at timestamptz,
  unread integer,
  can_ask_video boolean,
  last_id bigint,
  last_kind text,
  last_side text,
  last_text text,
  last_author text,
  last_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  with ids as (
    (select c.application_id as id
     from public.chats c
     where p_application is null
       and ((p_side = 'brand' and c.brand_id = p_owner) or (p_side = 'creator' and c.creator_id = p_owner))
     order by c.last_message_at desc
     limit p_limit)
    union all
    select p_application where p_application is not null
  ), base as materialized (
    select
      a.id, a.created_at, a.message, a.bid_amount, a.result, a.creator_id,
      l.id as campaign_id, l.brand_id, l.title, l.compensation_type, l.compensation_value, l.currency,
      l.gift_type, l.deliverables, l.deadline,
      c.application_id is not null as chat_exists,
      c.opened_at, c.last_message_at,
      a.result is not distinct from 'declined'
        or c.blocked_at is not null
        -- No chat yet, and one side closed another one of this pair: it cannot be opened.
        or (c.application_id is null and exists (
          select 1 from public.chat_blocks b where b.brand_id = l.brand_id and b.creator_id = a.creator_id)) as closed,
      case p_side when 'brand' then c.brand_read_id else c.creator_read_id end as my_read_id,
      case p_side when 'brand' then c.creator_read_at else c.brand_read_at end as other_read_at,
      case p_side when 'brand' then a.creator_id else l.brand_id end as other_id
    from ids
    join public.applications a on a.id = ids.id
    join public.campaigns l on l.id = a.campaign_id
    left join public.chats c on c.application_id = a.id
    where case p_side when 'brand' then l.brand_id when 'creator' then a.creator_id end = p_owner
      and (p_side = 'brand' or c.application_id is not null)
  )
  select
    x.id, x.chat_exists, x.opened_at is not null, x.closed, x.created_at, x.message, x.bid_amount, x.result, post.url,
    x.campaign_id, x.title, x.compensation_type::text, x.compensation_value, x.currency, x.gift_type::text,
    x.deliverables, x.deadline,
    case p_side when 'brand' then k.display_name else b.name end,
    case p_side when 'brand' then k.avatar_url else b.logo_url end,
    -- Instagram only: a phone or an e-mail never leaves these tables (founders, 2026-12-22).
    case p_side when 'brand' then kc.instagram else bc.instagram end,
    coalesce(s.chats, 0), s.minutes,
    x.other_read_at,
    coalesce(news.n, 0),
    p_side = 'brand' and x.result is not distinct from 'accepted' and not x.closed
      and b.review_status = 'approved' and post.url is null
      and not exists (
        select 1 from public.chat_messages r
        where r.chat_id = x.id and r.kind = 'video_request' and r.created_at > now() - interval '24 hours'),
    m.id, m.kind, m.side, m.text,
    case when p_side = 'brand' and m.side = 'brand' then p.full_name end,
    m.created_at
  from base x
  join public.brands b on b.id = x.brand_id
  join public.creators k on k.id = x.creator_id
  left join public.brand_contacts bc on p_side = 'creator' and bc.brand_id = x.brand_id
  left join public.creator_contacts kc on p_side = 'brand' and kc.creator_id = x.creator_id
  left join public.chat_reply_stats(array(select distinct o.other_id from base o)) s on s.owner_id = x.other_id
  left join lateral (
    select v.url from public.post_submissions v where v.application_id = x.id order by v.created_at desc limit 1
  ) post on true
  left join lateral (
    -- "Accepted" does not count: the automatic message under it does.
    select count(*)::integer as n from public.chat_messages u
    where u.chat_id = x.id and u.id > x.my_read_id and u.side <> p_side and u.kind <> 'accepted'
  ) news on true
  left join lateral (
    select * from public.chat_messages n where n.chat_id = x.id order by n.id desc limit 1
  ) m on true
  left join public.profiles p on p.id = m.sender_id
  order by x.last_message_at desc nulls last, x.id;
$$;

revoke all on function public.chat_inbox(text, uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.chat_inbox(text, uuid, uuid, integer) to service_role;
