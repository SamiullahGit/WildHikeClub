-- =====================================================================
-- Custom trips for members only
-- Run once in the Supabase SQL Editor (also appended to schema.sql).
-- A custom trip request now belongs to a signed-in member: it stores their
-- user id and email, members can read (only) their own requests so the
-- dashboard can show each request's status, and visitors without an account
-- can no longer submit one. Safe to run again.
-- =====================================================================

alter table public.custom_trip_requests add column if not exists user_id uuid references auth.users (id) on delete set null;
alter table public.custom_trip_requests add column if not exists customer_email text;
create index if not exists custom_requests_user_idx on public.custom_trip_requests (user_id, created_at desc);

-- Replaces "anyone can submit": only a signed-in member, for themselves.
drop policy if exists "custom: anyone can submit" on public.custom_trip_requests;
drop policy if exists "custom: members submit their own" on public.custom_trip_requests;
create policy "custom: members submit their own" on public.custom_trip_requests
  for insert to authenticated
  with check (user_id = auth.uid() and status = 'new' and quoted_pkr is null);

drop policy if exists "custom: members read their own" on public.custom_trip_requests;
create policy "custom: members read their own" on public.custom_trip_requests
  for select to authenticated
  using (user_id = auth.uid());
