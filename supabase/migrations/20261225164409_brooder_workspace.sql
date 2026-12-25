-- Brooder data is deliberately separate from the existing layer tables.
create table public.brooder_batches (
  id bigint generated always as identity primary key,
  name text not null check (length(trim(name)) between 1 and 150),
  planned_count integer not null check (planned_count > 0),
  expected_date date,
  arrival_date date,
  received_count integer,
  current_count integer,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  check ((arrival_date is null and received_count is null and current_count is null) or
         (arrival_date is not null and received_count > 0 and current_count between 0 and received_count))
);
alter table public.brooder_batches enable row level security;
revoke all on public.brooder_batches from public, anon, authenticated;
grant select on public.brooder_batches to authenticated;
grant insert (name, planned_count, expected_date) on public.brooder_batches to authenticated;
grant update (arrival_date, received_count) on public.brooder_batches to authenticated;
grant usage, select on sequence public.brooder_batches_id_seq to authenticated;
create policy brooder_batch_read on public.brooder_batches for select to authenticated using (
  exists (select 1 from public.farm_administrators where user_id=(select auth.uid())) or
  exists (select 1 from public.profiles where id=(select auth.uid()) and role='supervisor')
);
create policy brooder_batch_insert on public.brooder_batches for insert to authenticated with check (
  created_by=(select auth.uid()) and exists (select 1 from public.farm_administrators where user_id=(select auth.uid()))
);
create policy brooder_batch_arrival on public.brooder_batches for update to authenticated using (
  exists (select 1 from public.farm_administrators where user_id=(select auth.uid()))
) with check (exists (select 1 from public.farm_administrators where user_id=(select auth.uid())));

create function private.brooder_set_arrival() returns trigger language plpgsql security invoker set search_path=pg_catalog as $$
begin
  if new.arrival_date is distinct from old.arrival_date or new.received_count is distinct from old.received_count then
    if old.arrival_date is not null then raise exception 'Arrival was already recorded; contact the farm owner for corrections.'; end if;
    if new.arrival_date is null or new.arrival_date > (now() at time zone 'Africa/Lagos')::date or new.received_count is null or new.received_count <= 0 then
      raise exception 'Enter an actual arrival date and a positive chick count.';
    end if;
    new.current_count := new.received_count;
  end if;
  return new;
end $$;
revoke all on function private.brooder_set_arrival() from public, anon, authenticated;
create trigger brooder_set_arrival before update on public.brooder_batches for each row execute function private.brooder_set_arrival();

create table public.brooder_records (
  id bigint generated always as identity primary key,
  batch_id bigint not null references public.brooder_batches(id),
  record_date date not null,
  mortality integer not null default 0 check (mortality >= 0),
  feed_type text check (length(feed_type) <= 150),
  feed_bags numeric check (feed_bags > 0),
  medication text check (length(medication) <= 150),
  medication_details text check (length(medication_details) <= 500),
  notes text check (length(notes) <= 2000),
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  check ((feed_type is null and feed_bags is null) or (coalesce(length(trim(feed_type)),0) > 0 and feed_bags is not null and feed_bags > 0)),
  check (medication_details is null or coalesce(length(trim(medication)),0) > 0),
  check (mortality > 0 or feed_bags is not null or coalesce(length(trim(medication)),0) > 0 or coalesce(length(trim(notes)),0) > 0)
);
create index brooder_records_batch_date_idx on public.brooder_records(batch_id, record_date desc, id desc);
alter table public.brooder_records enable row level security;
revoke all on public.brooder_records from public, anon, authenticated;
grant select on public.brooder_records to authenticated;
grant insert (batch_id,record_date,mortality,feed_type,feed_bags,medication,medication_details,notes) on public.brooder_records to authenticated;
grant usage, select on sequence public.brooder_records_id_seq to authenticated;
create policy brooder_record_read on public.brooder_records for select to authenticated using (
  exists (select 1 from public.farm_administrators where user_id=(select auth.uid())) or
  (created_by=(select auth.uid()) and exists (select 1 from public.profiles where id=(select auth.uid()) and role='supervisor'))
);
create policy brooder_record_insert on public.brooder_records for insert to authenticated with check (
  created_by=(select auth.uid()) and (exists (select 1 from public.farm_administrators where user_id=(select auth.uid())) or
  exists (select 1 from public.profiles where id=(select auth.uid()) and role='supervisor'))
);

-- Locks the batch row so simultaneous reports cannot reduce the count below zero.
create function private.brooder_apply_record() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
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
  if new.mortality < 0 or new.mortality > batch_row.current_count then raise exception 'Mortality exceeds the number of birds available.'; end if;
  update public.brooder_batches set current_count=current_count-new.mortality where id=new.batch_id;
  return new;
end $$;
revoke all on function private.brooder_apply_record() from public, anon, authenticated;
create trigger brooder_apply_record before insert on public.brooder_records for each row execute function private.brooder_apply_record();
