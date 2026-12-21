create table public.farm_administrators (
  user_id uuid primary key references auth.users(id)
);
insert into public.farm_administrators (user_id)
  select id from public.profiles where role = 'admin';
do $$ begin
  if not exists (select 1 from public.farm_administrators) then
    raise exception 'No existing administrator found; access changes cancelled';
  end if;
end $$;
alter table public.farm_administrators enable row level security;
revoke all on public.farm_administrators from public, anon, authenticated;
grant select on public.farm_administrators to authenticated;
create policy farm_admin_read_self on public.farm_administrators for select to authenticated using (user_id = (select auth.uid()));

do $$
declare table_name text;
begin
  foreach table_name in array array['bird_batches','bird_mortality','capital_expenditures','egg_adjustments','egg_sales','expenses','farm_houses','farm_settings','feed_inventory','feed_purchases','feed_stock_settings','inventory','inventory_activity','poultry_houses','settings','suppliers','workers'] loop
    execute format('create policy farm_admin_gate on public.%I as restrictive for all to public using (exists (select 1 from public.farm_administrators where user_id = (select auth.uid())) or exists (select 1 from public.profiles where id = (select auth.uid()) and role = ''staff'')) with check (exists (select 1 from public.farm_administrators where user_id = (select auth.uid())) or exists (select 1 from public.profiles where id = (select auth.uid()) and role = ''staff''))', table_name);
  end loop;
end $$;

do $$
declare table_name text;
begin
  foreach table_name in array array['egg_production','feed_usage','medication_records'] loop
    execute format('create policy farm_supervisor_read on public.%I as restrictive for select to public using (exists (select 1 from public.farm_administrators where user_id = (select auth.uid())) or exists (select 1 from public.profiles where id = (select auth.uid()) and role in (''supervisor'',''staff'')))', table_name);
    execute format('create policy farm_supervisor_insert on public.%I as restrictive for insert to public with check (exists (select 1 from public.farm_administrators where user_id = (select auth.uid())) or exists (select 1 from public.profiles where id = (select auth.uid()) and role in (''supervisor'',''staff'')))', table_name);
    execute format('create policy farm_admin_update on public.%I as restrictive for update to public using (exists (select 1 from public.farm_administrators where user_id = (select auth.uid())) or exists (select 1 from public.profiles where id = (select auth.uid()) and role = ''staff'')) with check (exists (select 1 from public.farm_administrators where user_id = (select auth.uid())) or exists (select 1 from public.profiles where id = (select auth.uid()) and role = ''staff''))', table_name);
    execute format('create policy farm_admin_delete on public.%I as restrictive for delete to public using (exists (select 1 from public.farm_administrators where user_id = (select auth.uid())) or exists (select 1 from public.profiles where id = (select auth.uid()) and role = ''staff''))', table_name);
  end loop;
end $$;

create policy farm_profile_select_gate on public.profiles as restrictive for select to public using (id = (select auth.uid()) or exists (select 1 from public.farm_administrators where user_id = (select auth.uid())));
create policy farm_profile_insert_gate on public.profiles as restrictive for insert to public with check (exists (select 1 from public.farm_administrators where user_id = (select auth.uid())));
create policy farm_profile_update_gate on public.profiles as restrictive for update to public using (exists (select 1 from public.farm_administrators where user_id = (select auth.uid()))) with check (exists (select 1 from public.farm_administrators where user_id = (select auth.uid())));
create policy farm_profile_delete_gate on public.profiles as restrictive for delete to public using (exists (select 1 from public.farm_administrators where user_id = (select auth.uid())));

revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create function private.reconcile_inventory_update() returns trigger
language plpgsql security definer set search_path = pg_catalog as $$
declare total bigint;
begin
  if new.id <> 1 then return new; end if;
  if new.reconciliation_date is null then raise exception 'Inventory reconciliation is not configured'; end if;
  select greatest(0, coalesce(new.opening_crates,0)::bigint * 30 + coalesce(new.opening_pieces,0)
    + coalesce((select sum(coalesce(p.crates,0)::bigint * 30 + coalesce(p.pieces,0)) from public.egg_production p where p.date > new.reconciliation_date),0)
    - coalesce((select sum(coalesce(s.crates,0)::bigint * 30 + coalesce(s.pieces,0)) from public.egg_sales s where s.date > new.reconciliation_date),0)
    - coalesce((select sum(coalesce(a.crates,0)::bigint * 30 + coalesce(a.pieces,0)) from public.egg_adjustments a where a.date > new.reconciliation_date),0)) into total;
  new.crates := total / 30;
  new.pieces := total % 30;
  new.updated_at := clock_timestamp();
  return new;
end $$;
revoke all on function private.reconcile_inventory_update() from public, anon, authenticated;
create trigger inventory_reconcile_before_update before update on public.inventory for each row execute function private.reconcile_inventory_update();

create function private.reconcile_inventory_movement() returns trigger
language plpgsql security definer set search_path = pg_catalog as $$
begin
  if tg_table_name = 'egg_production' and tg_op = 'INSERT' and auth.uid() is not null
     and not exists (select 1 from public.farm_administrators where user_id = auth.uid())
     and exists (select 1 from public.profiles where id = auth.uid() and role = 'supervisor') then
    if new.date is null or new.birds is null or new.birds < 0 or new.crates is null or new.crates < 0 or new.pieces is null or new.pieces < 0 or new.pieces > 29 or coalesce(new.broken_eggs,0) < 0 or coalesce(new.mortality,0) < 0 then
      raise exception 'Enter valid non-negative production figures and 0–29 pieces';
    end if;
    insert into public.inventory_activity (type,crates,pieces,reference) values ('Production',new.crates,new.pieces,'Supervisor production');
  end if;
  update public.inventory set updated_at = clock_timestamp() where id = 1;
  if not found then raise exception 'Inventory row not found'; end if;
  return null;
end $$;
revoke all on function private.reconcile_inventory_movement() from public, anon, authenticated;
create trigger inventory_after_production after insert or update or delete on public.egg_production for each row execute function private.reconcile_inventory_movement();
create trigger inventory_after_sale after insert or update or delete on public.egg_sales for each row execute function private.reconcile_inventory_movement();
create trigger inventory_after_adjustment after insert or update or delete on public.egg_adjustments for each row execute function private.reconcile_inventory_movement();
