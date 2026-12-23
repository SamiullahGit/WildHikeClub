-- Demo: move Miranjani Summit into the past so the site shows a departed trip
-- (greyed card, "Departed · bookings closed", no Reserve button; the booking API refuses it).
-- Run in the Supabase SQL Editor. To undo, set the date back to a future day.
update public.trips
set start_date = '2026-12-19',
    date_label = 'Sat, Dec 19 · 6:30 AM'
where slug = 'miranjani-summit';
