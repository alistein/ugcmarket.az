-- The four daily jobs that Vercel crons used to call (vercel.json) now run like creator-emails
-- (20261220100001): pg_cron schedules, pg_net calls the route. The app can then be hosted anywhere:
-- the jobs follow the `app_url` Vault secret. Same times as before (UTC), same routes, same
-- `Authorization: Bearer $CRON_SECRET`.
--
-- Uses the two Vault secrets that already exist: `app_url` and `cron_secret`. Without them a job
-- runs and does nothing.
--
-- Apply this and remove the entries from vercel.json on the same day, between two job times
-- (for example after 15:00 UTC), so no job is skipped or runs twice.
--
-- social-stats works for up to 4 minutes, so it gets a 5-minute timeout. pg_net waits in its
-- background worker, so a long timeout holds nothing up.

create extension if not exists pg_cron;
create extension if not exists pg_net;

do $do$
declare
  j record;
begin
  for j in
    select *
    from (
      values
        ('indexnow', '41 2 * * *', 60000),
        ('social-stats', '17 3 * * *', 300000),
        ('brand-deadlines', '0 5 * * *', 60000),
        ('brand-digest', '0 15 * * *', 60000)
    ) as t (name, schedule, timeout_ms)
  loop
    perform cron.unschedule(jobid) from cron.job where jobname = j.name;

    perform cron.schedule(
      j.name,
      j.schedule,
      format(
        $job$
        select net.http_get(
          url := s.url || '/api/cron/%s',
          headers := jsonb_build_object('Authorization', 'Bearer ' || s.secret),
          timeout_milliseconds := %s
        )
        from (
          select
            (select decrypted_secret from vault.decrypted_secrets where name = 'app_url') as url,
            (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret') as secret
        ) s
        where s.url is not null and s.secret is not null;
        $job$,
        j.name,
        j.timeout_ms
      )
    );
  end loop;
end
$do$;
