-- The 15-minute trigger for creator interest e-mails and the Monday digest (spec "Creator interest
-- notifications", D10). Vercel crons on this project run once a day, so Supabase calls the route:
-- pg_cron schedules it, pg_net makes the request. No Edge Function: the work runs in the main app.
--
-- Needs two Vault secrets, set once by hand in the Supabase dashboard (SQL editor), never in git:
--   select vault.create_secret('https://www.ugcmarket.az', 'app_url');
--   select vault.create_secret('<the same value as CRON_SECRET on Vercel>', 'cron_secret');
-- Until both exist the job runs and does nothing (no URL, no request).

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobid) from cron.job where jobname = 'creator-emails';

select cron.schedule(
  'creator-emails',
  '*/15 * * * *',
  $$
  select net.http_get(
    url := s.url || '/api/cron/creator-emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || s.secret),
    timeout_milliseconds := 5000
  )
  from (
    select
      (select decrypted_secret from vault.decrypted_secrets where name = 'app_url') as url,
      (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret') as secret
  ) s
  where s.url is not null and s.secret is not null;
  $$
);
