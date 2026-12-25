-- Keep brooder alerts in the existing notification outbox; no layer record is created.
create function private.enqueue_brooder_alert() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare batch_name text;
begin
  if auth.uid() is null or new.created_by is distinct from auth.uid() or not (
    exists (select 1 from public.farm_administrators where user_id=auth.uid()) or
    (tg_table_name='brooder_records' and exists (select 1 from public.profiles where id=auth.uid() and role='supervisor'))
  ) then raise exception 'Not authorized'; end if;
  select name into batch_name from public.brooder_batches where id=new.batch_id;
  insert into public.farm_notification_outbox(event_key,event_type,payload)
  values (tg_table_name || ':' || new.id::text,tg_table_name,to_jsonb(new) || jsonb_build_object('batch_name',batch_name))
  on conflict (event_key) do nothing;
  return new;
end $$;
revoke all on function private.enqueue_brooder_alert() from public, anon, authenticated;
create trigger brooder_record_alert after insert on public.brooder_records for each row execute function private.enqueue_brooder_alert();
create trigger brooder_movement_alert after insert on public.brooder_movements for each row execute function private.enqueue_brooder_alert();

-- The separate push queue continues to read the email outbox without changing email status.
create or replace function public.enqueue_farm_push() returns void language sql security invoker set search_path=pg_catalog as $$
  insert into public.farm_push_deliveries (event_id,subscription_id)
  select event.id, subscription.id
  from public.farm_notification_outbox event
  join public.farm_push_subscriptions subscription on subscription.active and event.created_at >= subscription.created_at
  where event.event_type in ('egg_production','egg_sales','feed_inventory','feed_usage','expenses','medication_records','medication_due','low_feed','brooder_records','brooder_movements')
    and exists (select 1 from public.farm_administrators admin where admin.user_id=subscription.user_id)
  on conflict (event_id,subscription_id) do nothing;
$$;
revoke all on function public.enqueue_farm_push() from public, anon, authenticated;
grant execute on function public.enqueue_farm_push() to service_role;
