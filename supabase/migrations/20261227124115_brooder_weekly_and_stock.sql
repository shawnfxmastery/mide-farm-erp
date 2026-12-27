-- Weighings are separate from the existing layer flock and preserve individual observations.
create table public.brooder_weighings (
  id bigint generated always as identity primary key,
  batch_id bigint not null references public.brooder_batches(id),
  weighing_date date not null,
  sample_size integer not null check (sample_size > 0),
  average_weight_g numeric not null check (average_weight_g > 0 and average_weight_g <> 'NaN'::numeric),
  target_weight_g numeric check (target_weight_g > 0 and target_weight_g <> 'NaN'::numeric),
  notes text check (length(notes) <= 2000),
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
create index brooder_weighings_batch_date_idx on public.brooder_weighings(batch_id, weighing_date desc, id desc);
alter table public.brooder_weighings enable row level security;
revoke all on public.brooder_weighings from public, anon, authenticated;
grant select on public.brooder_weighings to authenticated;
grant insert (batch_id,weighing_date,sample_size,average_weight_g,target_weight_g,notes) on public.brooder_weighings to authenticated;
grant usage, select on sequence public.brooder_weighings_id_seq to authenticated;
create policy brooder_weighing_read on public.brooder_weighings for select to authenticated using (
  exists (select 1 from public.farm_administrators where user_id=(select auth.uid())) or
  (created_by=(select auth.uid()) and exists (select 1 from public.profiles where id=(select auth.uid()) and role='supervisor'))
);
create policy brooder_weighing_insert on public.brooder_weighings for insert to authenticated with check (
  created_by=(select auth.uid()) and (exists (select 1 from public.farm_administrators where user_id=(select auth.uid())) or
    exists (select 1 from public.profiles where id=(select auth.uid()) and role='supervisor'))
);
create function private.brooder_validate_weighing() returns trigger language plpgsql security invoker set search_path=pg_catalog as $$
declare b public.brooder_batches%rowtype;
begin
  select * into b from public.brooder_batches where id=new.batch_id;
  if not found or b.arrival_date is null or new.weighing_date < b.arrival_date or new.weighing_date > (now() at time zone 'Africa/Lagos')::date then
    raise exception 'Weighing date must be on or after arrival and not in the future.';
  end if;
  if new.sample_size > b.received_count then raise exception 'Sample size exceeds the number of chicks received.'; end if;
  return new;
end $$;
revoke all on function private.brooder_validate_weighing() from public, anon, authenticated;
create trigger brooder_validate_weighing before insert on public.brooder_weighings for each row execute function private.brooder_validate_weighing();

-- The supervisor can see flock totals without seeing other users' records or movement details.
create schema brooder_summary_private;
revoke all on schema brooder_summary_private from public, anon, authenticated;
grant usage on schema brooder_summary_private to authenticated;
create function brooder_summary_private.daily(p_batch bigint, p_start date, p_end date)
returns table (day date, opening bigint, deaths bigint, culls bigint, movements bigint, closing bigint, feed_kg numeric, feed_unknown bigint)
language plpgsql security definer set search_path=pg_catalog as $$
declare b public.brooder_batches%rowtype;
begin
  if auth.uid() is null or not (exists (select 1 from public.farm_administrators where user_id=auth.uid()) or exists (select 1 from public.profiles where id=auth.uid() and role='supervisor')) then
    raise exception 'Not authorized';
  end if;
  select * into b from public.brooder_batches where id=p_batch;
  if not found or b.arrival_date is null then raise exception 'Batch has not arrived.'; end if;
  if p_start is null or p_end is null or p_start < b.arrival_date or p_end < p_start or p_end > (now() at time zone 'Africa/Lagos')::date or p_end-p_start > 365 then raise exception 'Invalid date range.'; end if;
  return query
  with events as (
    select r.record_date as d, sum(r.mortality)::bigint as deaths, sum(r.culls)::bigint as culls, 0::bigint as moves,
      sum(case when r.feed_bags is not null and r.feed_bag_weight_kg is not null then r.feed_bags*r.feed_bag_weight_kg else 0 end) as kg,
      count(*) filter (where r.feed_bags is not null and r.feed_bag_weight_kg is null)::bigint as unknown
    from public.brooder_records r where r.batch_id=p_batch and r.voided_at is null and r.record_date <= p_end group by r.record_date
    union all
    select m.movement_date,0::bigint,0::bigint,sum(case when m.kind='correction_add' then m.quantity else -m.quantity end)::bigint,0::numeric,0::bigint
    from public.brooder_movements m where m.batch_id=p_batch and m.movement_date <= p_end group by m.movement_date
  ), prior as (
    select coalesce(sum(e.moves-e.deaths-e.culls),0)::bigint as delta from events e where e.d < p_start
  ), days as (
    select s::date as d from generate_series(p_start::timestamp,p_end::timestamp,interval '1 day') s
  ), totals as (
    select days.d, coalesce(sum(e.deaths),0)::bigint as dead, coalesce(sum(e.culls),0)::bigint as culled,
      coalesce(sum(e.moves),0)::bigint as moved, coalesce(sum(e.kg),0)::numeric as kg, coalesce(sum(e.unknown),0)::bigint as unknown
    from days left join events e on e.d=days.d group by days.d
  ), balances as (
    select t.*, b.received_count::bigint + (select delta from prior) + coalesce(sum(t.moved-t.dead-t.culled) over (order by t.d rows between unbounded preceding and 1 preceding),0)::bigint as opening
    from totals t
  )
  select x.d,x.opening,x.dead,x.culled,x.moved,x.opening+x.moved-x.dead-x.culled,x.kg,x.unknown from balances x order by x.d;
end $$;
revoke all on function brooder_summary_private.daily(bigint,date,date) from public, anon, authenticated;
grant execute on function brooder_summary_private.daily(bigint,date,date) to authenticated;
create function public.brooder_daily_summary(p_batch bigint,p_start date,p_end date)
returns table (day date, opening bigint, deaths bigint, culls bigint, movements bigint, closing bigint, feed_kg numeric, feed_unknown bigint)
language sql stable security invoker set search_path=pg_catalog as $$ select * from brooder_summary_private.daily(p_batch,p_start,p_end) $$;
revoke all on function public.brooder_daily_summary(bigint,date,date) from public, anon, authenticated;
grant execute on function public.brooder_daily_summary(bigint,date,date) to authenticated;
