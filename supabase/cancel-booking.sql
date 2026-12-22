-- =====================================================================
-- Member booking cancellation
-- Run once in the Supabase SQL Editor (also appended to schema.sql).
-- Adds a 'cancelled' status and cancel_my_booking(), which lets a signed-in
-- member cancel their OWN pending or approved booking before departure.
-- Approved seats go back to the trip. The refund decision follows the
-- published policy (full refund when cancelled 7+ days before departure)
-- and is written into admin_notes so the admin knows what to do.
-- =====================================================================

alter table public.bookings drop constraint if exists bookings_payment_status_check;
alter table public.bookings add constraint bookings_payment_status_check
  check (payment_status in ('pending_verification', 'approved', 'rejected', 'refunded', 'cancelled'));

-- Same as before, but admins may also set 'cancelled'.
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

create or replace function public.cancel_my_booking(p_booking_id uuid, p_reason text default null)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.bookings;
  t public.trips;
  days_left integer;
  note text;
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

  select * into t from public.trips where id = b.trip_id for update;
  if t.start_date is not null and t.start_date <= current_date then
    raise exception 'This trip has already started, so it can''t be cancelled online';
  end if;
  days_left := t.start_date - current_date;

  -- Approved bookings hold seats: give them back.
  if b.payment_status = 'approved' then
    update public.trips
       set seats_left = least(total_seats, seats_left + b.seats_booked)
     where id = t.id;
  end if;

  note := 'Cancelled by member'
       || coalesce(' ' || days_left || ' day(s) before departure', '')
       || case when days_left is null or days_left >= 7 then ' (full refund due)' else ' (less than 7 days: no refund under policy)' end
       || coalesce(': ' || nullif(trim(left(p_reason, 300)), ''), '');

  update public.bookings
     set payment_status = 'cancelled',
         admin_notes    = case when coalesce(admin_notes, '') = '' then note else admin_notes || E'\n' || note end
   where id = b.id
  returning * into b;

  return b;
end;
$$;

revoke execute on function public.cancel_my_booking(uuid, text) from public, anon;
grant  execute on function public.cancel_my_booking(uuid, text) to authenticated;
