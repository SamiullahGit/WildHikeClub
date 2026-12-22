-- =====================================================================
-- Gallery place ratings (run once in Supabase → SQL Editor; safe to
-- re-run). Already included in schema.sql for new projects.
--
-- Signed-in members rate each gallery place (album) from 1 to 5 stars,
-- one rating per member per place (rating again changes it). Visitors
-- only ever see the average and the count, never who rated what.
-- =====================================================================
create table if not exists public.place_ratings (
  place_slug  text not null check (char_length(place_slug) between 1 and 80),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  stars       smallint not null check (stars between 1 and 5),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (place_slug, user_id)
);

alter table public.place_ratings enable row level security;

-- Members see, add and change only their own ratings.
drop policy if exists "place_ratings: read own" on public.place_ratings;
create policy "place_ratings: read own" on public.place_ratings
  for select using (user_id = auth.uid());

drop policy if exists "place_ratings: insert own" on public.place_ratings;
create policy "place_ratings: insert own" on public.place_ratings
  for insert with check (user_id = auth.uid());

drop policy if exists "place_ratings: update own" on public.place_ratings;
create policy "place_ratings: update own" on public.place_ratings
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "place_ratings: delete own or admin" on public.place_ratings;
create policy "place_ratings: delete own or admin" on public.place_ratings
  for delete using (user_id = auth.uid() or public.is_admin());

-- Public summary: average and count per place, without user ids.
create or replace function public.place_rating_summary()
returns table (place_slug text, average numeric, ratings bigint)
language sql
stable
security definer
set search_path = public
as $$
  select place_slug, round(avg(stars)::numeric, 1), count(*)
  from public.place_ratings
  group by place_slug;
$$;

grant execute on function public.place_rating_summary() to anon, authenticated;
