-- =====================================================================
-- WILD Hike Club — database schema, RLS policies, RPCs and storage
-- Run in Supabase → SQL Editor (safe to re-run).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  phone       text,
  role        text not null default 'member' check (role in ('member', 'admin')),
  created_at  timestamptz not null default now()
);

-- Helper used by every admin policy. SECURITY DEFINER so it can read
-- profiles without recursing into the profiles RLS policies.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

-- Auto-create a profile row whenever someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'phone'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Members may edit their own profile but never their role. Changes made
-- from the SQL editor / service role (auth.uid() is null) are allowed,
-- which is how the first admin gets promoted.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role
     and auth.uid() is not null
     and not public.is_admin() then
    raise exception 'Only admins can change roles' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- ---------------------------------------------------------------------
-- trips
-- ---------------------------------------------------------------------
create table if not exists public.trips (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique,
  type           text not null check (type in ('hike', 'tour')),
  title          text not null,
  region         text not null,
  days           integer not null default 1 check (days >= 1),
  difficulty     text not null check (difficulty in ('Easy', 'Moderate', 'Challenging')),
  date_label     text not null,
  start_date     date,
  seats_left     integer not null check (seats_left >= 0),
  total_seats    integer not null check (total_seats > 0),
  pkr_price      integer not null check (pkr_price >= 0),
  old_pkr_price  integer check (old_pkr_price is null or old_pkr_price >= 0),
  image_url      text,
  summary        text not null default '',
  itinerary      jsonb not null default '[]'::jsonb,
  includes       jsonb not null default '[]'::jsonb,
  is_published   boolean not null default true,
  created_at     timestamptz not null default now(),
  constraint trips_seats_within_total check (seats_left <= total_seats)
);

create index if not exists trips_published_start_idx on public.trips (is_published, start_date);

-- ---------------------------------------------------------------------
-- bookings
-- ---------------------------------------------------------------------
create sequence if not exists public.booking_code_seq start 1001;

create table if not exists public.bookings (
  id                 uuid primary key default gen_random_uuid(),
  booking_code       text not null unique default ('WILD-' || nextval('public.booking_code_seq')::text),
  trip_id            uuid not null references public.trips (id) on delete restrict,
  user_id            uuid references auth.users (id) on delete set null,
  customer_name      text not null,
  customer_email     text not null,
  customer_phone     text not null,
  seats_booked       integer not null check (seats_booked between 1 and 20),
  currency_code      text not null default 'PKR',
  amount_paid        numeric(14, 2) not null default 0,   -- total in currency_code
  amount_pkr         numeric(14, 2) not null default 0,   -- same total in PKR (used for revenue KPIs)
  payment_method     text not null check (payment_method in ('raast_bank', 'card_intl')),
  payment_proof_url  text,                                 -- storage path inside the payment-proofs bucket
  transaction_ref    text,
  payment_status     text not null default 'pending_verification'
                     check (payment_status in ('pending_verification', 'approved', 'rejected', 'refunded')),
  admin_notes        text,
  created_at         timestamptz not null default now()
);

create index if not exists bookings_trip_idx on public.bookings (trip_id);
create index if not exists bookings_status_idx on public.bookings (payment_status, created_at desc);
create index if not exists bookings_user_idx on public.bookings (user_id);

-- ---------------------------------------------------------------------
-- custom_trip_requests
-- ---------------------------------------------------------------------
create table if not exists public.custom_trip_requests (
  id              uuid primary key default gen_random_uuid(),
  customer_name   text not null,
  customer_phone  text not null,
  destination     text not null,
  group_size      integer not null check (group_size between 1 and 500),
  notes           text,
  status          text not null default 'new' check (status in ('new', 'quoted', 'confirmed', 'archived')),
  quoted_pkr      integer check (quoted_pkr is null or quoted_pkr >= 0),
  created_at      timestamptz not null default now()
);

create index if not exists custom_requests_status_idx on public.custom_trip_requests (status, created_at desc);

-- ---------------------------------------------------------------------
-- gallery_items
-- ---------------------------------------------------------------------
create table if not exists public.gallery_items (
  id              uuid primary key default gen_random_uuid(),
  title           text not null,
  location_label  text not null default '',
  image_url       text not null,
  created_at      timestamptz not null default now()
);

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.profiles              enable row level security;
alter table public.trips                 enable row level security;
alter table public.bookings              enable row level security;
alter table public.custom_trip_requests  enable row level security;
alter table public.gallery_items         enable row level security;

-- profiles -------------------------------------------------------------
drop policy if exists "profiles: read own or admin" on public.profiles;
create policy "profiles: read own or admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles: update own or admin" on public.profiles;
create policy "profiles: update own or admin" on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- trips ----------------------------------------------------------------
drop policy if exists "trips: public read published" on public.trips;
create policy "trips: public read published" on public.trips
  for select using (is_published or public.is_admin());

drop policy if exists "trips: admin insert" on public.trips;
create policy "trips: admin insert" on public.trips
  for insert with check (public.is_admin());

drop policy if exists "trips: admin update" on public.trips;
create policy "trips: admin update" on public.trips
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "trips: admin delete" on public.trips;
create policy "trips: admin delete" on public.trips
  for delete using (public.is_admin());

-- bookings -------------------------------------------------------------
-- Anyone can submit a booking, but only in the pending state and only
-- for themselves. (The app inserts through the service role after
-- server-side validation; this policy keeps direct API use safe too.)
drop policy if exists "bookings: anyone can create pending" on public.bookings;
create policy "bookings: anyone can create pending" on public.bookings
  for insert with check (
    payment_status = 'pending_verification'
    and admin_notes is null
    and (user_id is null or user_id = auth.uid())
  );

drop policy if exists "bookings: read own or admin" on public.bookings;
create policy "bookings: read own or admin" on public.bookings
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists "bookings: admin update" on public.bookings;
create policy "bookings: admin update" on public.bookings
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "bookings: admin delete" on public.bookings;
create policy "bookings: admin delete" on public.bookings
  for delete using (public.is_admin());

-- custom_trip_requests -------------------------------------------------
drop policy if exists "custom: anyone can submit" on public.custom_trip_requests;
create policy "custom: anyone can submit" on public.custom_trip_requests
  for insert with check (status = 'new' and quoted_pkr is null);

drop policy if exists "custom: admin read" on public.custom_trip_requests;
create policy "custom: admin read" on public.custom_trip_requests
  for select using (public.is_admin());

drop policy if exists "custom: admin update" on public.custom_trip_requests;
create policy "custom: admin update" on public.custom_trip_requests
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "custom: admin delete" on public.custom_trip_requests;
create policy "custom: admin delete" on public.custom_trip_requests
  for delete using (public.is_admin());

-- gallery_items --------------------------------------------------------
drop policy if exists "gallery: public read" on public.gallery_items;
create policy "gallery: public read" on public.gallery_items
  for select using (true);

drop policy if exists "gallery: admin insert" on public.gallery_items;
create policy "gallery: admin insert" on public.gallery_items
  for insert with check (public.is_admin());

drop policy if exists "gallery: admin update" on public.gallery_items;
create policy "gallery: admin update" on public.gallery_items
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "gallery: admin delete" on public.gallery_items;
create policy "gallery: admin delete" on public.gallery_items
  for delete using (public.is_admin());

-- =====================================================================
-- Booking status RPCs (atomic seat accounting)
-- =====================================================================
-- Moving a booking INTO 'approved' takes seats from the trip; moving it
-- OUT of 'approved' (reject / refund / back to pending) gives them back.
-- Both rows are locked so concurrent approvals can't oversell a trip.
create or replace function public.set_booking_status(
  p_booking_id uuid,
  p_status     text,
  p_note       text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.bookings;
  t public.trips;
begin
  if not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  if p_status not in ('pending_verification', 'approved', 'rejected', 'refunded') then
    raise exception 'Invalid status: %', p_status;
  end if;

  select * into b from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'Booking not found';
  end if;

  select * into t from public.trips where id = b.trip_id for update;

  if p_status = 'approved' and b.payment_status <> 'approved' then
    if t.seats_left < b.seats_booked then
      raise exception 'Only % seat(s) left on %', t.seats_left, t.title;
    end if;
    update public.trips set seats_left = seats_left - b.seats_booked where id = t.id;
  elsif b.payment_status = 'approved' and p_status <> 'approved' then
    update public.trips
       set seats_left = least(total_seats, seats_left + b.seats_booked)
     where id = t.id;
  end if;

  update public.bookings
     set payment_status = p_status,
         admin_notes    = coalesce(nullif(trim(p_note), ''), admin_notes)
   where id = p_booking_id
  returning * into b;

  return b;
end;
$$;

create or replace function public.approve_booking(p_booking_id uuid)
returns public.bookings
language sql
security definer
set search_path = public
as $$
  select * from public.set_booking_status(p_booking_id, 'approved', null);
$$;

create or replace function public.reject_booking(p_booking_id uuid, p_reason text)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'A rejection reason is required';
  end if;
  return public.set_booking_status(p_booking_id, 'rejected', 'Rejected: ' || trim(p_reason));
end;
$$;

revoke execute on function public.set_booking_status(uuid, text, text) from public, anon;
revoke execute on function public.approve_booking(uuid)               from public, anon;
revoke execute on function public.reject_booking(uuid, text)          from public, anon;
grant  execute on function public.set_booking_status(uuid, text, text) to authenticated;
grant  execute on function public.approve_booking(uuid)               to authenticated;
grant  execute on function public.reject_booking(uuid, text)          to authenticated;

-- =====================================================================
-- Storage buckets & policies
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('trip-images', 'trip-images', true, 8388608,
     array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('payment-proofs', 'payment-proofs', false, 5242880,
     array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- trip-images: public read, admin write
drop policy if exists "trip-images: public read" on storage.objects;
create policy "trip-images: public read" on storage.objects
  for select using (bucket_id = 'trip-images');

drop policy if exists "trip-images: admin insert" on storage.objects;
create policy "trip-images: admin insert" on storage.objects
  for insert with check (bucket_id = 'trip-images' and public.is_admin());

drop policy if exists "trip-images: admin update" on storage.objects;
create policy "trip-images: admin update" on storage.objects
  for update using (bucket_id = 'trip-images' and public.is_admin());

drop policy if exists "trip-images: admin delete" on storage.objects;
create policy "trip-images: admin delete" on storage.objects
  for delete using (bucket_id = 'trip-images' and public.is_admin());

-- payment-proofs: anyone may upload a receipt, only admins can read/delete
drop policy if exists "payment-proofs: public upload" on storage.objects;
create policy "payment-proofs: public upload" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'payment-proofs');

drop policy if exists "payment-proofs: admin read" on storage.objects;
create policy "payment-proofs: admin read" on storage.objects
  for select using (bucket_id = 'payment-proofs' and public.is_admin());

drop policy if exists "payment-proofs: admin delete" on storage.objects;
create policy "payment-proofs: admin delete" on storage.objects
  for delete using (bucket_id = 'payment-proofs' and public.is_admin());

-- =====================================================================
-- Translation cache for trip / gallery content (machine translation,
-- stored once per sentence per language). Server-only: RLS on, no policies.
-- =====================================================================
create table if not exists public.content_translations (
  lang         text not null,
  source_hash  text not null,
  source       text not null,
  translated   text not null,
  created_at   timestamptz not null default now(),
  primary key (lang, source_hash)
);
alter table public.content_translations enable row level security;

-- =====================================================================
-- Gallery place ratings (1–5 stars per member per place)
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

-- =====================================================================
-- Member booking cancellation
-- Run once in the Supabase SQL Editor (also appended to schema.sql).
-- Adds a 'cancelled' status and cancel_my_booking(), which lets a signed-in
-- member cancel their OWN pending or approved booking before departure.
-- Approved seats go back to the trip. The refund follows the published
-- policy (days counted in Pakistan time up to the departure date):
--   5+ days before  -> full refund
--   2-4 days before -> 75% back (25% fee)
--   1 day before    -> 50% back (50% fee)
--   departure day   -> can't be cancelled online
-- The member says where the refund should go (JazzCash, Easypaisa or a bank
-- account, with the account holder's name and number). The amount and the
-- account are stored on the booking and copied into admin_notes, so the
-- admin knows what to send and where. refunded_at dates the last step of the
-- member's refund timeline. Keep these numbers in step with lib/cancellation.ts.
-- Safe to run again: it only adds missing columns and replaces the functions.
-- =====================================================================

alter table public.bookings drop constraint if exists bookings_payment_status_check;
alter table public.bookings add constraint bookings_payment_status_check
  check (payment_status in ('pending_verification', 'approved', 'rejected', 'refunded', 'cancelled'));

-- What a member's cancellation owes them, so the admin sees the refund at a glance.
alter table public.bookings add column if not exists cancelled_at       timestamptz;
alter table public.bookings add column if not exists cancel_days_before integer;
alter table public.bookings add column if not exists refund_pct         integer;
alter table public.bookings add column if not exists refund_due_pkr     numeric(14, 2);
-- Where the member wants the refund sent, and when the admin sent it.
alter table public.bookings add column if not exists refund_method         text;
alter table public.bookings add column if not exists refund_bank           text;
alter table public.bookings add column if not exists refund_account_name   text;
alter table public.bookings add column if not exists refund_account_number text;
alter table public.bookings add column if not exists refunded_at           timestamptz;

-- Same as before, but admins may also set 'cancelled', marking a booking
-- refunded records when (shown on the member's refund timeline), and only
-- these status changes are allowed (same as ADMIN_NEXT_STATUS in lib/types.ts):
--   pending_verification -> approved | rejected | cancelled
--   approved             -> refunded | rejected | cancelled
--   cancelled            -> refunded
--   rejected, refunded   -> final, never changed again (so a rejected
--                           booking can't be approved later)
create or replace function public.set_booking_status(
  p_booking_id uuid,
  p_status     text,
  p_note       text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.bookings;
  t public.trips;
begin
  if not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  if p_status not in ('pending_verification', 'approved', 'rejected', 'refunded', 'cancelled') then
    raise exception 'Invalid status: %', p_status;
  end if;

  select * into b from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'Booking not found';
  end if;

  if b.payment_status = p_status then
    raise exception 'This booking is already %', replace(p_status, '_', ' ');
  end if;
  if b.payment_status = 'rejected' then
    raise exception 'This booking was rejected, so it is closed and can''t be changed. The member needs to book again.';
  end if;
  if b.payment_status = 'refunded' then
    raise exception 'This booking was refunded and is closed.';
  end if;
  if not (
       (b.payment_status = 'pending_verification' and p_status in ('approved', 'rejected', 'cancelled'))
    or (b.payment_status = 'approved'             and p_status in ('refunded', 'rejected', 'cancelled'))
    or (b.payment_status = 'cancelled'            and p_status = 'refunded')
  ) then
    raise exception 'A % booking can''t be changed to %', replace(b.payment_status, '_', ' '), replace(p_status, '_', ' ');
  end if;

  select * into t from public.trips where id = b.trip_id for update;

  if p_status = 'approved' and b.payment_status <> 'approved' then
    if t.seats_left < b.seats_booked then
      raise exception 'Only % seat(s) left on %', t.seats_left, t.title;
    end if;
    update public.trips set seats_left = seats_left - b.seats_booked where id = t.id;
  elsif b.payment_status = 'approved' and p_status <> 'approved' then
    update public.trips
       set seats_left = least(total_seats, seats_left + b.seats_booked)
     where id = t.id;
  end if;

  update public.bookings
     set payment_status = p_status,
         refunded_at    = case when p_status = 'refunded' then now() else null end,
         admin_notes    = coalesce(nullif(trim(p_note), ''), admin_notes)
   where id = p_booking_id
  returning * into b;

  return b;
end;
$$;

-- The older two-argument version is replaced by one that also takes the refund account.
drop function if exists public.cancel_my_booking(uuid, text);

create or replace function public.cancel_my_booking(
  p_booking_id     uuid,
  p_reason         text default null,
  p_refund_method  text default null,
  p_refund_bank    text default null,
  p_account_name   text default null,
  p_account_number text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.bookings;
  t public.trips;
  today_pk date := (now() at time zone 'Asia/Karachi')::date;
  days_left integer;
  v_pct integer;
  paid numeric;
  refund_amt numeric;
  note text;
  v_method text := lower(nullif(trim(p_refund_method), ''));
  v_bank   text := nullif(trim(left(p_refund_bank, 80)), '');
  v_name   text := nullif(trim(left(p_account_name, 80)), '');
  v_number text := upper(regexp_replace(coalesce(p_account_number, ''), '[\s-]', '', 'g'));
begin
  if auth.uid() is null then
    raise exception 'Please sign in to cancel a booking' using errcode = '42501';
  end if;

  select * into b from public.bookings where id = p_booking_id for update;
  if not found or b.user_id is distinct from auth.uid() then
    raise exception 'Booking not found';
  end if;
  if b.payment_status not in ('pending_verification', 'approved') then
    raise exception 'This booking can no longer be cancelled';
  end if;

  if v_method is null or v_method not in ('jazzcash', 'easypaisa', 'bank') then
    raise exception 'Choose where to send your refund: JazzCash, Easypaisa or a bank account';
  end if;
  if v_name is null or length(v_name) < 2 then
    raise exception 'Enter the name on the refund account';
  end if;
  if v_method = 'bank' then
    if v_bank is null then
      raise exception 'Enter the name of your bank';
    end if;
    if v_number !~ '^[A-Z0-9]{8,34}$' then
      raise exception 'Enter a valid account number or IBAN';
    end if;
  else
    v_bank := null;
    v_number := regexp_replace(v_number, '^(\+?92|0092)', '0');
    if v_number !~ '^03[0-9]{9}$' then
      raise exception 'Enter an 11-digit mobile number starting with 03';
    end if;
  end if;

  select * into t from public.trips where id = b.trip_id for update;
  if t.start_date is not null and t.start_date < today_pk then
    raise exception 'This trip has already started, so it can''t be cancelled online';
  end if;
  days_left := t.start_date - today_pk;
  if days_left is not null and days_left < 1 then
    raise exception 'Bookings can''t be cancelled online on the day of departure. Please message us on WhatsApp.';
  end if;

  v_pct := case
    when days_left is null or days_left >= 5 then 100
    when days_left >= 2 then 75
    else 50
  end;
  paid := round(coalesce(b.amount_pkr, 0));
  refund_amt := round(paid * v_pct / 100.0);

  -- Approved bookings hold seats: give them back.
  if b.payment_status = 'approved' then
    update public.trips
       set seats_left = least(total_seats, seats_left + b.seats_booked)
     where id = t.id;
  end if;

  note := 'Cancelled by member'
       || coalesce(' ' || days_left || ' day(s) before departure', '')
       || '. Refund due: ' || v_pct || '% = Rs ' || to_char(refund_amt, 'FM999,999,999,990')
       || case when v_pct < 100
               then ' (cancellation fee kept: Rs ' || to_char(paid - refund_amt, 'FM999,999,999,990') || ')'
               else '' end
       || '. Send refund to: '
       || case v_method when 'jazzcash' then 'JazzCash' when 'easypaisa' then 'Easypaisa' else 'Bank (' || v_bank || ')' end
       || ' · ' || v_name || ' · ' || v_number
       || coalesce('. Reason: ' || nullif(trim(left(p_reason, 300)), ''), '');

  update public.bookings
     set payment_status     = 'cancelled',
         cancelled_at       = now(),
         cancel_days_before = days_left,
         refund_pct         = v_pct,
         refund_due_pkr     = refund_amt,
         refund_method         = v_method,
         refund_bank           = v_bank,
         refund_account_name   = v_name,
         refund_account_number = v_number,
         refunded_at           = null,
         admin_notes        = case when coalesce(admin_notes, '') = '' then note else admin_notes || E'\n' || note end
   where id = b.id
  returning * into b;

  return b;
end;
$$;

revoke execute on function public.cancel_my_booking(uuid, text, text, text, text, text) from public, anon;
grant  execute on function public.cancel_my_booking(uuid, text, text, text, text, text) to authenticated;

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
