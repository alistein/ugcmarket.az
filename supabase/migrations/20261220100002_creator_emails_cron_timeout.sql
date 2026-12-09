-- The creator e-mails job (20261220100001) gave up after 5 s while a cold Vercel function was still
-- answering, so its result never reached net._http_response. Same job, 60 s timeout. pg_net waits in
-- its background worker, so a longer timeout holds nothing up.

select cron.unschedule(jobid) from cron.job where jobname = 'creator-emails';

select cron.schedule(
  'creator-emails',
  '*/15 * * * *',
  $$
  select net.http_get(
    url := s.url || '/api/cron/creator-emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || s.secret),
    timeout_milliseconds := 60000
  )
  from (
    select
      (select decrypted_secret from vault.decrypted_secrets where name = 'app_url') as url,
      (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret') as secret
  ) s
  where s.url is not null and s.secret is not null;
  $$
);
