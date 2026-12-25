-- Owners can void an incorrect daily entry without deleting its history.
alter table public.brooder_records add column void_reason text, add column voided_at timestamptz, add column voided_by uuid references auth.users(id);
grant update (void_reason) on public.brooder_records to authenticated;
create policy brooder_record_void on public.brooder_records for update to authenticated using (
  exists (select 1 from public.farm_administrators where user_id=(select auth.uid()))
) with check (exists (select 1 from public.farm_administrators where user_id=(select auth.uid())));

create function private.brooder_void_record() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare batch_row public.brooder_batches%rowtype;
begin
  if auth.uid() is null or not exists (select 1 from public.farm_administrators where user_id=auth.uid()) then raise exception 'Only the farm owner can void a record.'; end if;
  if old.voided_at is not null then raise exception 'This record has already been voided.'; end if;
  if coalesce(length(trim(new.void_reason)),0)=0 or length(new.void_reason)>2000 then raise exception 'Enter a reason for voiding this record.'; end if;
  select * into batch_row from public.brooder_batches where id=old.batch_id for update;
  if not found or batch_row.current_count + old.mortality > batch_row.received_count then raise exception 'This correction would make the bird count invalid.'; end if;
  update public.brooder_batches set current_count=current_count+old.mortality where id=old.batch_id;
  new.void_reason := trim(new.void_reason); new.voided_at := now(); new.voided_by := auth.uid();
  return new;
end $$;
revoke all on function private.brooder_void_record() from public, anon, authenticated;
create trigger brooder_void_record before update on public.brooder_records for each row execute function private.brooder_void_record();

create function private.enqueue_brooder_void_alert() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare batch_name text;
begin
  if auth.uid() is null or new.voided_by is distinct from auth.uid() or not exists (select 1 from public.farm_administrators where user_id=auth.uid()) then raise exception 'Not authorized'; end if;
  select name into batch_name from public.brooder_batches where id=new.batch_id;
  insert into public.farm_notification_outbox(event_key,event_type,payload)
  values ('brooder_record_void:' || new.id::text,'brooder_record_voided',to_jsonb(new) || jsonb_build_object('batch_name',batch_name))
  on conflict (event_key) do nothing;
  return new;
end $$;
revoke all on function private.enqueue_brooder_void_alert() from public, anon, authenticated;
create trigger brooder_void_alert after update on public.brooder_records for each row execute function private.enqueue_brooder_void_alert();

create or replace function public.enqueue_farm_push() returns void language sql security invoker set search_path=pg_catalog as $$
  insert into public.farm_push_deliveries (event_id,subscription_id)
  select event.id, subscription.id from public.farm_notification_outbox event
  join public.farm_push_subscriptions subscription on subscription.active and event.created_at >= subscription.created_at
  where event.event_type in ('egg_production','egg_sales','feed_inventory','feed_usage','expenses','medication_records','medication_due','low_feed','brooder_records','brooder_movements','brooder_record_voided')
    and exists (select 1 from public.farm_administrators admin where admin.user_id=subscription.user_id)
  on conflict (event_id,subscription_id) do nothing;
$$;
revoke all on function public.enqueue_farm_push() from public, anon, authenticated;
grant execute on function public.enqueue_farm_push() to service_role;
