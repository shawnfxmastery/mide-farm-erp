create table public.farm_push_subscriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id),
  endpoint text not null check (length(endpoint) between 1 and 2048),
  p256dh text not null check (length(p256dh) = 87),
  auth_secret text not null check (length(auth_secret) = 22),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, endpoint)
);
alter table public.farm_push_subscriptions enable row level security;
revoke all on public.farm_push_subscriptions from public, anon, authenticated;
grant select on public.farm_push_subscriptions to authenticated;
grant insert (user_id,endpoint,p256dh,auth_secret,active) on public.farm_push_subscriptions to authenticated;
-- PostgREST upsert updates all supplied columns, including the conflict keys.
-- RLS WITH CHECK keeps the account owner fixed even with these column grants.
grant update (user_id,endpoint,p256dh,auth_secret,active) on public.farm_push_subscriptions to authenticated;
grant delete on public.farm_push_subscriptions to authenticated;
grant usage,select on sequence public.farm_push_subscriptions_id_seq to authenticated;
grant select,update,delete on public.farm_push_subscriptions to service_role;
create policy farm_push_subscription_select on public.farm_push_subscriptions for select to authenticated using (
  user_id = (select auth.uid()) and exists (select 1 from public.farm_administrators where user_id = (select auth.uid()))
);
create policy farm_push_subscription_insert on public.farm_push_subscriptions for insert to authenticated with check (
  user_id = (select auth.uid()) and exists (select 1 from public.farm_administrators where user_id = (select auth.uid()))
);
create policy farm_push_subscription_update on public.farm_push_subscriptions for update to authenticated using (
  user_id = (select auth.uid()) and exists (select 1 from public.farm_administrators where user_id = (select auth.uid()))
) with check (
  user_id = (select auth.uid()) and exists (select 1 from public.farm_administrators where user_id = (select auth.uid()))
);
create policy farm_push_subscription_delete on public.farm_push_subscriptions for delete to authenticated using (
  user_id = (select auth.uid()) and exists (select 1 from public.farm_administrators where user_id = (select auth.uid()))
);
create function private.refresh_push_subscription_start() returns trigger
language plpgsql security invoker set search_path = pg_catalog as $$
begin
  if not old.active and new.active then new.created_at := now(); end if;
  return new;
end $$;
revoke all on function private.refresh_push_subscription_start() from public, anon, authenticated;
create trigger refresh_push_subscription_start before update of active on public.farm_push_subscriptions for each row execute function private.refresh_push_subscription_start();

create table public.farm_push_deliveries (
  event_id bigint not null references public.farm_notification_outbox(id),
  subscription_id bigint not null references public.farm_push_subscriptions(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','sending','sent','cancelled')),
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  claimed_at timestamptz,
  sent_at timestamptz,
  primary key (event_id,subscription_id)
);
alter table public.farm_push_deliveries enable row level security;
revoke all on public.farm_push_deliveries from public, anon, authenticated;
grant select,insert,update on public.farm_push_deliveries to service_role;
create index farm_push_pending_idx on public.farm_push_deliveries (available_at,event_id) where status in ('pending','sending');

create index farm_notification_outbox_created_idx on public.farm_notification_outbox (created_at, id);

-- Called by a separate scheduler, not by farm-record or email transactions.
create function public.enqueue_farm_push() returns void
language sql security invoker set search_path = pg_catalog as $$
  insert into public.farm_push_deliveries (event_id,subscription_id)
  select event.id, subscription.id
  from public.farm_notification_outbox event
  join public.farm_push_subscriptions subscription on subscription.active and event.created_at >= subscription.created_at
  where event.event_type in ('egg_production','egg_sales','feed_inventory','feed_usage','expenses','medication_records','medication_due','low_feed')
    and exists (select 1 from public.farm_administrators admin where admin.user_id=subscription.user_id)
  on conflict (event_id,subscription_id) do nothing;
$$;
revoke all on function public.enqueue_farm_push() from public, anon, authenticated;
grant execute on function public.enqueue_farm_push() to service_role;

create function public.claim_farm_push()
returns table(event_id bigint, subscription_id bigint, endpoint text, p256dh text, auth_secret text, event_type text, payload jsonb, attempts integer, claimed_at timestamptz)
language sql security invoker set search_path = pg_catalog as $$
  with candidates as (
    select delivery.event_id,delivery.subscription_id
    from public.farm_push_deliveries delivery
    join public.farm_push_subscriptions subscription on subscription.id=delivery.subscription_id and subscription.active
    join public.farm_notification_outbox event on event.id=delivery.event_id and event.created_at>=subscription.created_at
    where ((delivery.status='pending' and delivery.available_at<=now()) or (delivery.status='sending' and delivery.claimed_at<now()-interval '5 minutes'))
      and exists (select 1 from public.farm_administrators admin where admin.user_id=subscription.user_id)
    order by delivery.available_at,delivery.event_id
    for update of delivery skip locked limit 10
  ), claimed as (
    update public.farm_push_deliveries delivery
    set status='sending',claimed_at=clock_timestamp(),attempts=delivery.attempts+1
    from candidates
    where delivery.event_id=candidates.event_id and delivery.subscription_id=candidates.subscription_id
    returning delivery.*
  )
  select claimed.event_id,claimed.subscription_id,subscription.endpoint,subscription.p256dh,subscription.auth_secret,event.event_type,event.payload,claimed.attempts,claimed.claimed_at
  from claimed
  join public.farm_push_subscriptions subscription on subscription.id=claimed.subscription_id
  join public.farm_notification_outbox event on event.id=claimed.event_id;
$$;
revoke all on function public.claim_farm_push() from public, anon, authenticated;
grant execute on function public.claim_farm_push() to service_role;
