-- Every new table in public starts with row level security on. Supabase Cloud did this for us; the trigger was lost in
-- the move to our own server (2026-12-29). Without it a migration that forgets RLS leaves its table open to
-- everyone, because anon and authenticated get grants on new tables by default. Re-running is safe.

create or replace function public.rls_auto_enable()
returns event_trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  cmd record;
begin
  for cmd in
    select objid from pg_event_trigger_ddl_commands()
    where object_type in ('table', 'partitioned table') and schema_name = 'public'
  loop
    execute format('alter table %s enable row level security', cmd.objid::regclass);
  end loop;
end;
$$;

revoke all on function public.rls_auto_enable() from public, anon, authenticated, service_role;

drop event trigger if exists ensure_rls;
create event trigger ensure_rls on ddl_command_end
  when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  execute function public.rls_auto_enable();
