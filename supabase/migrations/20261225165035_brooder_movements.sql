-- Admin-only, append-only movements. These do not create layer records or sales revenue.
create table public.brooder_movements (
  id bigint generated always as identity primary key,
  batch_id bigint not null references public.brooder_batches(id),
  movement_date date not null,
  kind text not null check (kind in ('sale','transfer','correction_add','correction_remove')),
  quantity integer not null check (quantity > 0),
  note text check (length(note) <= 2000),
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  check (kind not in ('correction_add','correction_remove') or coalesce(length(trim(note)),0) > 0)
);
create index brooder_movements_batch_date_idx on public.brooder_movements(batch_id,movement_date desc,id desc);
alter table public.brooder_movements enable row level security;
revoke all on public.brooder_movements from public, anon, authenticated;
grant select on public.brooder_movements to authenticated;
grant insert (batch_id,movement_date,kind,quantity,note) on public.brooder_movements to authenticated;
grant usage,select on sequence public.brooder_movements_id_seq to authenticated;
create policy brooder_movement_read on public.brooder_movements for select to authenticated using (
  exists (select 1 from public.farm_administrators where user_id=(select auth.uid()))
);
create policy brooder_movement_insert on public.brooder_movements for insert to authenticated with check (
  created_by=(select auth.uid()) and exists (select 1 from public.farm_administrators where user_id=(select auth.uid()))
);

create function private.brooder_apply_movement() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare batch_row public.brooder_batches%rowtype; next_count integer;
begin
  if auth.uid() is null or new.created_by is distinct from auth.uid() or not exists (
    select 1 from public.farm_administrators where user_id=auth.uid()
  ) then raise exception 'Only the farm owner can record sales, transfers or corrections.'; end if;
  select * into batch_row from public.brooder_batches where id=new.batch_id for update;
  if not found or batch_row.arrival_date is null or new.movement_date < batch_row.arrival_date or new.movement_date > (now() at time zone 'Africa/Lagos')::date then
    raise exception 'Movement date must be on or after arrival and not in the future.';
  end if;
  if new.quantity is null or new.quantity <= 0 then raise exception 'Enter a positive number of birds.'; end if;
  next_count := batch_row.current_count + case when new.kind='correction_add' then new.quantity else -new.quantity end;
  if next_count < 0 or next_count > batch_row.received_count then raise exception 'This movement would make the bird count invalid.'; end if;
  update public.brooder_batches set current_count=next_count where id=new.batch_id;
  return new;
end $$;
revoke all on function private.brooder_apply_movement() from public, anon, authenticated;
create trigger brooder_apply_movement before insert on public.brooder_movements for each row execute function private.brooder_apply_movement();
