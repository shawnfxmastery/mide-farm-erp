-- Daily conditions are optional; missing measurements remain unknown, not zero.
alter table public.brooder_records
  add column culls integer not null default 0 check (culls >= 0),
  add column temperature_am_c numeric,
  add column temperature_pm_c numeric,
  add column water_litres numeric check (water_litres >= 0),
  add column feed_bag_weight_kg numeric check (feed_bag_weight_kg > 0),
  add constraint brooder_bag_weight_requires_feed check (feed_bag_weight_kg is null or feed_bags is not null);

alter table public.brooder_records drop constraint brooder_records_check2;
alter table public.brooder_records add constraint brooder_record_has_content check (
  mortality > 0 or culls > 0 or feed_bags is not null or temperature_am_c is not null or temperature_pm_c is not null or water_litres is not null or
  coalesce(length(trim(medication)),0) > 0 or coalesce(length(trim(notes)),0) > 0
);
grant insert (culls,temperature_am_c,temperature_pm_c,water_litres,feed_bag_weight_kg) on public.brooder_records to authenticated;

-- Mortality and culls are distinct, but both remove birds from the brooder.
create or replace function private.brooder_apply_record() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare batch_row public.brooder_batches%rowtype;
begin
  if auth.uid() is null or new.created_by is distinct from auth.uid() or not (
    exists (select 1 from public.farm_administrators where user_id=auth.uid()) or
    exists (select 1 from public.profiles where id=auth.uid() and role='supervisor')
  ) then raise exception 'Not authorized'; end if;
  select * into batch_row from public.brooder_batches where id=new.batch_id for update;
  if not found or batch_row.arrival_date is null or new.record_date < batch_row.arrival_date or new.record_date > (now() at time zone 'Africa/Lagos')::date then
    raise exception 'Record date must be on or after the actual arrival and not in the future.';
  end if;
  if new.mortality < 0 or new.culls < 0 or new.mortality > batch_row.current_count or new.culls > batch_row.current_count - new.mortality then
    raise exception 'Mortality plus culls exceeds the number of birds available.';
  end if;
  update public.brooder_batches set current_count=current_count-new.mortality-new.culls where id=new.batch_id;
  return new;
end $$;
revoke all on function private.brooder_apply_record() from public, anon, authenticated;

-- Voiding restores both mortality and culls, once, without deleting history.
create or replace function private.brooder_void_record() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare batch_row public.brooder_batches%rowtype;
begin
  if auth.uid() is null or not exists (select 1 from public.farm_administrators where user_id=auth.uid()) then raise exception 'Only the farm owner can void a record.'; end if;
  if old.voided_at is not null then raise exception 'This record has already been voided.'; end if;
  if coalesce(length(trim(new.void_reason)),0)=0 or length(new.void_reason)>2000 then raise exception 'Enter a reason for voiding this record.'; end if;
  select * into batch_row from public.brooder_batches where id=old.batch_id for update;
  if not found or batch_row.current_count::bigint + old.mortality + old.culls > batch_row.received_count then raise exception 'This correction would make the bird count invalid.'; end if;
  update public.brooder_batches set current_count=current_count+old.mortality+old.culls where id=old.batch_id;
  new.void_reason := trim(new.void_reason); new.voided_at := now(); new.voided_by := auth.uid();
  return new;
end $$;
revoke all on function private.brooder_void_record() from public, anon, authenticated;
