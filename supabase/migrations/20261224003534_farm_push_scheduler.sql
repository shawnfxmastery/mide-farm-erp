do $setup$
declare job_id bigint;
begin
  if not exists (select 1 from cron.job where jobname = 'mide-farm-phone-alerts') then
    select cron.schedule('mide-farm-phone-alerts','* * * * *', $command$
      select net.http_post(
        url := 'https://www.midesfarm.com/api/internal/farm-push',
        headers := jsonb_build_object(
          'Content-Type','application/json',
          'Authorization','Bearer ' || minute.value || '.' ||
            encode(extensions.hmac('mide-farm-push:' || minute.value,
              (select decrypted_secret from vault.decrypted_secrets where name='mide_farm_alert_secret'),
              'sha256'),'hex')),
        body := '{}'::jsonb, timeout_milliseconds := 60000)
      from (select floor(extract(epoch from now()) / 60)::bigint::text as value) minute;
    $command$) into job_id;
    perform cron.alter_job(job_id, active := false);
  end if;
end
$setup$;
