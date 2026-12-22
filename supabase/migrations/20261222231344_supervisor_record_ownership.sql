-- Earlier records remain unattributed; never guess their original author.
alter table public.egg_production add column created_by uuid references auth.users(id);
alter table public.feed_usage add column created_by uuid references auth.users(id);
alter table public.medication_records add column created_by uuid references auth.users(id);
alter table public.egg_production alter column created_by set default auth.uid();
alter table public.feed_usage alter column created_by set default auth.uid();
alter table public.medication_records alter column created_by set default auth.uid();

create function private.stamp_record_creator() returns trigger
language plpgsql security invoker set search_path = pg_catalog as $$
begin
  if auth.uid() is not null then new.created_by := auth.uid(); end if;
  return new;
end $$;
revoke all on function private.stamp_record_creator() from public, anon, authenticated;
create trigger stamp_egg_production_creator before insert on public.egg_production for each row execute function private.stamp_record_creator();
create trigger stamp_feed_usage_creator before insert on public.feed_usage for each row execute function private.stamp_record_creator();
create trigger stamp_medication_creator before insert on public.medication_records for each row execute function private.stamp_record_creator();

do $$
declare table_name text;
begin
  foreach table_name in array array['egg_production','feed_usage','medication_records'] loop
    execute format('create policy supervisor_own_history on public.%I as restrictive for select to authenticated using (exists (select 1 from public.farm_administrators where user_id=(select auth.uid())) or exists (select 1 from public.profiles where id=(select auth.uid()) and role=''staff'') or created_by=(select auth.uid()) or created_by is null)',table_name);
  end loop;
end $$;
create index egg_production_creator_date_idx on public.egg_production (created_by,date desc,id desc);
create index feed_usage_creator_date_idx on public.feed_usage (created_by,usage_date desc,id desc);
create index medication_records_creator_date_idx on public.medication_records (created_by,date desc,id desc);
