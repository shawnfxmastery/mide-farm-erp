-- Optional flock details. A delivery date is not assumed to be a hatch date.
alter table public.brooder_batches
  add column pen_id text check (char_length(pen_id) <= 150),
  add column breed text check (char_length(breed) <= 150),
  add column hatch_date date,
  add column hatchery_supplier text check (char_length(hatchery_supplier) <= 200),
  add constraint brooder_hatch_before_arrival check (hatch_date is null or arrival_date is null or hatch_date <= arrival_date);

grant insert (pen_id,breed,hatch_date,hatchery_supplier) on public.brooder_batches to authenticated;
grant update (name,planned_count,expected_date,pen_id,breed,hatch_date,hatchery_supplier) on public.brooder_batches to authenticated;
