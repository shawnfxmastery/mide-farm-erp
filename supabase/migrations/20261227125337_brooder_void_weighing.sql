-- Preserve original measurements and an audit trail when an owner corrects an error.
alter table public.brooder_weighings
  add column void_reason text,
  add column voided_at timestamptz,
  add column voided_by uuid references auth.users(id);

grant update (void_reason) on public.brooder_weighings to authenticated;
create policy brooder_weighing_void on public.brooder_weighings for update to authenticated
  using (exists (select 1 from public.farm_administrators where user_id=(select auth.uid())))
  with check (exists (select 1 from public.farm_administrators where user_id=(select auth.uid())));

create function private.brooder_void_weighing() returns trigger
language plpgsql security invoker set search_path=pg_catalog as $$
begin
  if auth.uid() is null or not exists (select 1 from public.farm_administrators where user_id=auth.uid()) then
    raise exception 'Only the farm owner can void a weighing.';
  end if;
  if old.voided_at is not null then raise exception 'This weighing has already been voided.'; end if;
  if coalesce(length(trim(new.void_reason)),0)=0 or length(new.void_reason)>2000 then
    raise exception 'Enter a reason for voiding this weighing.';
  end if;
  new.void_reason := trim(new.void_reason);
  new.voided_at := now();
  new.voided_by := auth.uid();
  return new;
end $$;
revoke all on function private.brooder_void_weighing() from public, anon, authenticated;
create trigger brooder_void_weighing before update on public.brooder_weighings
  for each row execute function private.brooder_void_weighing();
