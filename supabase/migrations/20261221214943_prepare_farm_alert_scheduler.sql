create extension if not exists pg_cron;
create extension if not exists pg_net;

-- pg_net's queue can be read by database roles. Only a short-lived HMAC, not
-- the long-lived Vault secret, is placed in the request headers.

do $$ begin
  if exists (select 1 from cron.job where jobname='mide-farm-alerts') then
    raise exception 'The farm alert scheduler already exists';
  end if;
end $$;
select cron.schedule('mide-farm-alerts','* * * * *',$job$
  select net.http_post(
    url := 'https://www.midesfarm.com/api/internal/farm-notifications',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || tick.minute || '.' || encode(extensions.hmac('mide-farm-alerts:' || tick.minute, (select decrypted_secret from vault.decrypted_secrets where name='mide_farm_alert_secret'), 'sha256'),'hex')),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  ) from (select floor(extract(epoch from clock_timestamp())/60)::bigint::text as minute) tick;
$job$);
select cron.alter_job((select jobid from cron.job where jobname='mide-farm-alerts'), active:=false);
