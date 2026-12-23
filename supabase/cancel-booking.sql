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
