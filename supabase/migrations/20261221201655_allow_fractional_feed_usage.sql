alter table public.feed_usage
  alter column bags_used type numeric using bags_used::numeric;

alter table public.feed_inventory
  alter column daily_usage type numeric using daily_usage::numeric;
