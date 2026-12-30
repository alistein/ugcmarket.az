-- Access tests, run by scripts/test-rls.sh on a throwaway database with all migrations applied.
-- Every statement runs the way PostgREST runs it: as anon / authenticated, with the person's JWT claims.
\set QUIET on
set client_min_messages = warning;

create schema t;
create table t.results (n int generated always as identity, name text, ok boolean, wanted text, got text);

-- Runs `q` as `who` (null: signed out) and compares the outcome: the number of rows, or 'denied' (42501).
-- What the statement changed stays for the next test.
create function t.expect(name text, who uuid, q text, wanted text, as_role text default null) returns void
language plpgsql as $$
declare
  r text := coalesce(as_role, case when who is null then 'anon' else 'authenticated' end);
  got text;
  n int;
begin
  begin
    perform set_config('request.jwt.claims', json_strip_nulls(json_build_object('sub', who, 'role', r))::text, true);
    perform set_config('role', r, true);
    execute q;
    get diagnostics n = row_count;
    got := n::text;
  exception
    when insufficient_privilege then got := 'denied';
    when others then got := sqlstate || ' ' || sqlerrm;
  end;
  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', '', true);
  insert into t.results (name, ok, wanted, got) values (name, got = wanted, wanted, got);
end $$;

-- ── People, brands and listings ───────────────────────────────────────────
\set ann     '\'00000000-0000-0000-0000-0000000000a1\''
\set bob     '\'00000000-0000-0000-0000-0000000000a2\''
\set pending '\'00000000-0000-0000-0000-0000000000a3\''
\set refused '\'00000000-0000-0000-0000-0000000000a4\''
\set cem     '\'00000000-0000-0000-0000-0000000000a5\''
\set owner   '\'00000000-0000-0000-0000-0000000000b1\''
\set member  '\'00000000-0000-0000-0000-0000000000b2\''
\set removed '\'00000000-0000-0000-0000-0000000000b3\''
\set rival   '\'00000000-0000-0000-0000-0000000000b4\''

insert into auth.users (id, email)
select v::uuid, right(v, 2) || '@test.local'
from unnest(array[:ann, :bob, :pending, :refused, :cem, :owner, :member, :removed, :rival]) v;
update public.profiles set role = case when id::text like '%a_' then 'creator' else 'brand' end::public.user_role;

-- A creator's and a brand's id is their account's id with c / d in front, to keep the statements readable.
insert into public.creators (id, profile_id, handle, display_name, city, review_status)
select ('c' || right(id::text, 35))::uuid, id, 'creator_' || right(id::text, 2), 'Creator', 'baku',
  case id when :pending then 'pending' when :refused then 'rejected' else 'approved' end::public.review_status
from public.profiles where role = 'creator';
insert into public.brands (id, profile_id, name, category, review_status)
select ('d' || right(id::text, 35))::uuid, id, 'Brand', 'food', 'approved'
from public.profiles where id in (:owner, :rival);
insert into public.brand_members (brand_id, profile_id, role)
select 'd0000000-0000-0000-0000-0000000000b1', v::uuid, 'member' from unnest(array[:member, :removed]) v;

-- e1 published, e2 closed, e3 draft: the owner's. e4 published: the rival's.
insert into public.campaigns (id, brand_id, title, description, category, network, deliverables,
  compensation_type, compensation_value, compensation_details, deadline, requirements, status, published_at)
select ('e0000000-0000-0000-0000-0000000000e' || k)::uuid, ('d0000000-0000-0000-0000-0000000000b' || b)::uuid,
  'Listing ' || k, 'A listing for the tests', 'food', 'instagram', '[{"format":"reels","count":1}]',
  'money', 150, 'Paid in cash', current_date + 30, 'None', s::public.campaign_status, now()
from (values (1, 1, 'published'), (2, 1, 'closed'), (3, 1, 'draft'), (4, 4, 'published')) as v (k, b, s);

-- f1, f2: Ann, accepted on the published and the closed listing. f3: Bob, no answer yet. f4: Bob, declined.
insert into public.applications (id, campaign_id, creator_id, result)
select ('f0000000-0000-0000-0000-0000000000f' || k)::uuid, ('e0000000-0000-0000-0000-0000000000e' || l)::uuid,
  ('c0000000-0000-0000-0000-0000000000a' || c)::uuid, r
from (values (1, 1, 1, 'accepted'), (2, 2, 1, 'accepted'), (3, 1, 2, null), (4, 2, 2, 'declined')) as v (k, l, c, r);

-- ── Post links: published (1) and closed (2) listing ──────────────────────
select t.expect(l || ': accepted creator adds the link', :ann,
  format('insert into public.post_submissions (application_id, url) values (%L, ''https://i/1'') returning id', a), '1'),
  t.expect(l || ': accepted creator reads the link', :ann,
  format('select id, url from public.post_submissions where application_id = %L', a), '1'),
  t.expect(l || ': accepted creator replaces the link', :ann,
  format('update public.post_submissions set url = ''https://i/2'', seen_by_brand_at = null where application_id = %L returning id', a), '1'),
  t.expect(l || ': the creator cannot mark it seen', :ann,
  format('update public.post_submissions set seen_by_brand_at = now() where application_id = %L', a), 'denied'),
  t.expect(l || ': another creator cannot add a link', :bob,
  format('insert into public.post_submissions (application_id, url) values (%L, ''https://i/3'')', a), 'denied'),
  t.expect(l || ': another creator cannot read the link', :bob,
  format('select id from public.post_submissions where application_id = %L', a), '0'),
  t.expect(l || ': another creator cannot replace the link', :bob,
  format('update public.post_submissions set url = ''https://i/3'' where application_id = %L', a), '0'),
  t.expect(l || ': signed out cannot read the link', null,
  format('select id from public.post_submissions where application_id = %L', a), '0'),
  t.expect(l || ': another brand cannot read the link', :rival,
  format('select id from public.post_submissions where application_id = %L', a), '0'),
  t.expect(l || ': another brand cannot mark it seen', :rival,
  format('update public.post_submissions set seen_by_brand_at = now() where application_id = %L', a), '0'),
  t.expect(l || ': the brand''s owner reads the link', :owner,
  format('select id from public.post_submissions where application_id = %L', a), '1'),
  t.expect(l || ': a team member reads the link', :member,
  format('select id from public.post_submissions where application_id = %L', a), '1'),
  t.expect(l || ': a team member marks it seen', :member,
  format('update public.post_submissions set seen_by_brand_at = now() where application_id = %L returning id', a), '1'),
  t.expect(l || ': the brand''s owner cannot edit the link', :owner,
  format('update public.post_submissions set url = ''https://i/4'' where application_id = %L', a), 'denied'),
  t.expect(l || ': a team member cannot edit the link', :member,
  format('update public.post_submissions set url = ''https://i/4'' where application_id = %L', a), 'denied')
from (values ('published listing', 'f0000000-0000-0000-0000-0000000000f1'),
             ('closed listing', 'f0000000-0000-0000-0000-0000000000f2')) as v (l, a) \g /dev/null

select t.expect('post: a creator without an answer cannot add a link', :bob,
  'insert into public.post_submissions (application_id, url) values (''f0000000-0000-0000-0000-0000000000f3'', ''https://i/5'')', 'denied') \g /dev/null
select t.expect('post: a declined creator cannot add a link', :bob,
  'insert into public.post_submissions (application_id, url) values (''f0000000-0000-0000-0000-0000000000f4'', ''https://i/5'')', 'denied') \g /dev/null

-- ── Applications ──────────────────────────────────────────────────────────
select t.expect('application update: a creator cannot move it to another listing', :ann,
  'update public.applications set campaign_id = ''e0000000-0000-0000-0000-0000000000e4'' where id = ''f0000000-0000-0000-0000-0000000000f1''', 'denied') \g /dev/null
select t.expect('application update: a creator cannot change the message', :ann,
  'update public.applications set message = ''x'' where id = ''f0000000-0000-0000-0000-0000000000f1''', 'denied') \g /dev/null
select t.expect('application update: a creator cannot accept themself', :bob,
  'update public.applications set result = ''accepted'' where id = ''f0000000-0000-0000-0000-0000000000f3''', 'denied') \g /dev/null
select t.expect('application update: the brand cannot write it directly', :owner,
  'update public.applications set result = ''accepted'' where id = ''f0000000-0000-0000-0000-0000000000f3''', 'denied') \g /dev/null
select t.expect('application: the server writes the result', null,
  'update public.applications set result = ''declined'' where id = ''f0000000-0000-0000-0000-0000000000f3''', '1', 'service_role') \g /dev/null
select t.expect('application: the server writes "time ran out" as the reason', null,
  'update public.applications set result_reason = ''expired'' where id = ''f0000000-0000-0000-0000-0000000000f3''', '1', 'service_role') \g /dev/null
select t.expect('application: an approved creator applies', :ann,
  'insert into public.applications (campaign_id, creator_id, message) values (''e0000000-0000-0000-0000-0000000000e4'', ''c0000000-0000-0000-0000-0000000000a1'', ''Hi'') returning id', '1') \g /dev/null
select t.expect('application: a pending creator cannot apply', :pending,
  'insert into public.applications (campaign_id, creator_id) values (''e0000000-0000-0000-0000-0000000000e1'', ''c0000000-0000-0000-0000-0000000000a3'')', 'denied') \g /dev/null
select t.expect('application: a creator cannot accept themself while applying', :bob,
  'insert into public.applications (campaign_id, creator_id, result) values (''e0000000-0000-0000-0000-0000000000e4'', ''c0000000-0000-0000-0000-0000000000a2'', ''accepted'')', 'denied') \g /dev/null
select t.expect('application: a rejected creator cannot apply', :refused,
  'insert into public.applications (campaign_id, creator_id) values (''e0000000-0000-0000-0000-0000000000e1'', ''c0000000-0000-0000-0000-0000000000a4'')', 'denied') \g /dev/null
select t.expect('application: nobody applies to a closed listing', :cem,
  'insert into public.applications (campaign_id, creator_id) values (''e0000000-0000-0000-0000-0000000000e2'', ''c0000000-0000-0000-0000-0000000000a5'')', 'denied') \g /dev/null
select t.expect('application: nobody applies for another creator', :ann,
  'insert into public.applications (campaign_id, creator_id) values (''e0000000-0000-0000-0000-0000000000e4'', ''c0000000-0000-0000-0000-0000000000a2'')', 'denied') \g /dev/null
select t.expect('application: a creator reads only their own', :bob, 'select id from public.applications', '2') \g /dev/null
select t.expect('application: another brand reads only its own', :rival, 'select id from public.applications', '1') \g /dev/null

-- ── Pay on listings ───────────────────────────────────────────────────────
select t.expect('pay: ' || w || ' cannot read ' || c, u::uuid,
  format('select %s from public.campaigns where id = ''e0000000-0000-0000-0000-0000000000e1''', c), 'denied')
from (values ('signed out', null), ('another brand', :rival), ('a creator', :ann)) as who (w, u),
     (values ('compensation_value'), ('compensation_details'), ('*')) as col (c) \g /dev/null
select t.expect('pay: signed out cannot filter by it', null, 'select id from public.campaigns where compensation_value > 100', 'denied') \g /dev/null
select t.expect('pay: another brand cannot sort by it', :rival, 'select id from public.campaigns order by compensation_value', 'denied') \g /dev/null
select t.expect('pay: another brand cannot read it through an update', :rival,
  'update public.campaigns set title = title returning compensation_value', 'denied') \g /dev/null
select t.expect('listing: the server reads pay', null,
  'select compensation_value, compensation_details from public.campaigns where status = ''published''', '2', 'service_role') \g /dev/null

-- Every other column stays readable. A new campaigns column without its grant fails here.
insert into t.results (name, ok, wanted, got)
select 'listing: ' || r || ' may read ' || a.attname, has_column_privilege(r, a.attrelid, a.attnum, 'select'), 'grant', 'no grant'
from pg_attribute a, unnest(array['anon', 'authenticated']) r
where a.attrelid = 'public.campaigns'::regclass and a.attnum > 0 and not a.attisdropped
  and a.attname not in ('compensation_value', 'compensation_details');

select t.expect('listing: signed out sees the board with its brands', null,
  'select c.id, c.slug, c.title, c.compensation_type, c.gift_type, c.deadline, b.name from public.campaigns c join public.brands b on b.id = c.brand_id where c.status = ''published''', '2') \g /dev/null
select t.expect('listing: another brand sees published ones only', :rival, 'select id, title from public.campaigns', '2') \g /dev/null
select t.expect('listing: a team member sees every status of their brand', :member,
  'select id, title, status from public.campaigns where brand_id = ''d0000000-0000-0000-0000-0000000000b1''', '3') \g /dev/null
select t.expect('listing: a team member creates one with pay', :member,
  'insert into public.campaigns (brand_id, title, network, deliverables, compensation_type, compensation_value, compensation_details) values (''d0000000-0000-0000-0000-0000000000b1'', ''New'', ''instagram'', ''[]'', ''money'', 10, ''x'') returning id, title, status', '1') \g /dev/null
select t.expect('listing: a team member changes its pay', :member,
  'update public.campaigns set compensation_value = 20 where id = ''e0000000-0000-0000-0000-0000000000e3'' returning id', '1') \g /dev/null
select t.expect('listing: a team member cannot publish directly', :member,
  'update public.campaigns set status = ''published'' where id = ''e0000000-0000-0000-0000-0000000000e3''', 'denied') \g /dev/null
select t.expect('listing: another brand cannot change it', :rival,
  'update public.campaigns set compensation_value = 1 where id = ''e0000000-0000-0000-0000-0000000000e1''', '0') \g /dev/null

-- ── Creator portfolio: only the owner, and only through the columns meant for them ──
-- 1a: Ann's video, 1b: Bob's. 2a: a folder Ann made, 3a: a brand in her portfolio (added by the server).
insert into public.portfolio_items (id, creator_id, url, network, position) values
  ('10000000-0000-0000-0000-00000000001a', 'c0000000-0000-0000-0000-0000000000a1', 'https://i/a', 'instagram', 0),
  ('10000000-0000-0000-0000-00000000001b', 'c0000000-0000-0000-0000-0000000000a2', 'https://i/b', 'instagram', 0);
insert into public.portfolio_folders (id, creator_id, name) values
  ('10000000-0000-0000-0000-00000000002a', 'c0000000-0000-0000-0000-0000000000a1', 'Food');
-- 2b, 2c: starting folders, which only creators from before 20261231150000 can have.
insert into public.portfolio_folders (id, creator_id, kind, name, slug) values
  ('10000000-0000-0000-0000-00000000002b', 'c0000000-0000-0000-0000-0000000000a1', 'personal', 'Personal', 'personal'),
  ('10000000-0000-0000-0000-00000000002c', 'c0000000-0000-0000-0000-0000000000a2', 'personal', 'Personal', 'personal')
on conflict do nothing;
insert into public.portfolio_brands (id, creator_id, handle, name) values
  ('10000000-0000-0000-0000-00000000003a', 'c0000000-0000-0000-0000-0000000000a1', 'food.brand', 'Food brand');

select t.expect('portfolio: signed out cannot read ' || tab, null, 'select 1 from public.' || tab, 'denied')
from unnest(array['portfolio_folders', 'portfolio_folder_slugs', 'portfolio_folder_items', 'portfolio_brands',
  'portfolio_brand_items']) tab \g /dev/null
select t.expect('portfolio: a creator starts without folders and reads the ones they have', :ann, 'select id from public.portfolio_folders', '2') \g /dev/null
select t.expect('portfolio: another creator reads only theirs', :bob, 'select id from public.portfolio_folders', '1') \g /dev/null
select t.expect('portfolio: a brand reads none', :owner, 'select id from public.portfolio_folders', '0') \g /dev/null
select t.expect('portfolio: a creator makes a folder', :bob,
  'insert into public.portfolio_folders (creator_id, name) values (''c0000000-0000-0000-0000-0000000000a2'', ''Beauty'') returning id', '1') \g /dev/null
select t.expect('portfolio: nobody makes a folder for someone else', :bob,
  'insert into public.portfolio_folders (creator_id, name) values (''c0000000-0000-0000-0000-0000000000a1'', ''Mine'')', 'denied') \g /dev/null
select t.expect('portfolio: a creator cannot choose the link', :ann,
  'update public.portfolio_folders set slug = ''x'' where id = ''10000000-0000-0000-0000-00000000002a''', 'denied') \g /dev/null
select t.expect('portfolio: another creator cannot rename a folder', :bob,
  'update public.portfolio_folders set name = ''x'' where id = ''10000000-0000-0000-0000-00000000002a''', '0') \g /dev/null
select t.expect('portfolio: a creator renames their folder', :ann,
  'update public.portfolio_folders set name = ''Food brands'' where id = ''10000000-0000-0000-0000-00000000002a'' returning id', '1') \g /dev/null
select t.expect('portfolio: the old link is kept', :ann, 'select slug from public.portfolio_folder_slugs where slug = ''food''', '1') \g /dev/null
select t.expect('portfolio: another creator cannot delete a folder', :bob,
  'delete from public.portfolio_folders where creator_id = ''c0000000-0000-0000-0000-0000000000a1''', '0') \g /dev/null
select t.expect('portfolio: a creator deletes a starting folder', :ann, 'delete from public.portfolio_folders where kind = ''personal''', '1') \g /dev/null
select t.expect('portfolio: a creator files their video', :ann,
  'insert into public.portfolio_folder_items (folder_id, portfolio_item_id) values (''10000000-0000-0000-0000-00000000002a'', ''10000000-0000-0000-0000-00000000001a'')', '1') \g /dev/null
select t.expect('portfolio: a creator cannot file someone else''s video', :ann,
  'insert into public.portfolio_folder_items (folder_id, portfolio_item_id) values (''10000000-0000-0000-0000-00000000002a'', ''10000000-0000-0000-0000-00000000001b'')', 'denied') \g /dev/null
select t.expect('portfolio: another creator cannot empty the folder', :bob,
  'delete from public.portfolio_folder_items where folder_id = ''10000000-0000-0000-0000-00000000002a''', '0') \g /dev/null
select t.expect('portfolio: a creator cannot add a brand past the lookup', :ann,
  'insert into public.portfolio_brands (creator_id, handle, name) values (''c0000000-0000-0000-0000-0000000000a1'', ''nike'', ''Nike'')', 'denied') \g /dev/null
select t.expect('portfolio: a creator cannot change the brand''s account', :ann, 'update public.portfolio_brands set handle = ''nike''', 'denied') \g /dev/null
select t.expect('portfolio: a creator renames the brand', :ann, 'update public.portfolio_brands set name = ''Food'' returning id', '1') \g /dev/null
select t.expect('portfolio: a creator links their video to the brand', :ann,
  'insert into public.portfolio_brand_items (portfolio_brand_id, portfolio_item_id) values (''10000000-0000-0000-0000-00000000003a'', ''10000000-0000-0000-0000-00000000001a'')', '1') \g /dev/null
select t.expect('portfolio: another creator sees no brands', :bob, 'select id from public.portfolio_brands', '0') \g /dev/null
select t.expect('portfolio: a creator deletes the folder they made', :ann,
  'delete from public.portfolio_folders where id = ''10000000-0000-0000-0000-00000000002a''', '1') \g /dev/null

-- ── The team ──────────────────────────────────────────────────────────────
select t.expect('team: a member cannot change the brand', :member,
  'update public.brands set name = ''x'' where id = ''d0000000-0000-0000-0000-0000000000b1''', '0') \g /dev/null
select t.expect('team: a member cannot make themself an owner', :member,
  'update public.brand_members set role = ''owner'' where profile_id = ''00000000-0000-0000-0000-0000000000b2''', '0') \g /dev/null
select t.expect('team: a member cannot remove a colleague', :member,
  'delete from public.brand_members where profile_id = ''00000000-0000-0000-0000-0000000000b3''', '0') \g /dev/null
select t.expect('team: before removal a member sees the drafts', :removed,
  'select id from public.campaigns where status = ''draft'' and id = ''e0000000-0000-0000-0000-0000000000e3''', '1') \g /dev/null
select t.expect('team: the owner removes a member', :owner,
  'delete from public.brand_members where profile_id = ''00000000-0000-0000-0000-0000000000b3''', '1') \g /dev/null
select t.expect('team: a removed member sees no drafts', :removed, 'select id from public.campaigns where status <> ''published''', '0') \g /dev/null
select t.expect('team: a removed member sees no applications', :removed, 'select id from public.applications', '0') \g /dev/null
select t.expect('team: a removed member sees no post links', :removed, 'select id from public.post_submissions', '0') \g /dev/null
select t.expect('team: a removed member cannot mark a post seen', :removed,
  'update public.post_submissions set seen_by_brand_at = now()', '0') \g /dev/null
select t.expect('team: a removed member cannot change a listing', :removed,
  'update public.campaigns set title = ''x'' where id = ''e0000000-0000-0000-0000-0000000000e1''', '0') \g /dev/null

-- ── New tables ────────────────────────────────────────────────────────────
-- A migration that forgets row level security must not leave its table open.
create table public.forgotten (id int);
insert into public.forgotten values (1);
grant select on public.forgotten to anon, authenticated;
select t.expect('new table: a visitor reads nothing', null, 'select id from public.forgotten', '0') \g /dev/null
select t.expect('new table: a signed-in person reads nothing', :ann, 'select id from public.forgotten', '0') \g /dev/null

-- ── Result ────────────────────────────────────────────────────────────────
\pset tuples_only on
\pset format unaligned
select 'FAIL  ' || name || ' (wanted ' || wanted || ', got ' || got || ')' from t.results where not ok order by n;
select count(*) filter (where ok) || ' of ' || count(*) || ' access tests passed' from t.results;
do $$ begin
  if exists (select 1 from t.results where not ok) then raise exception 'access tests failed'; end if;
end $$;
