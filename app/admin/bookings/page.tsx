import { Suspense } from "react";
import { BookingsManager } from "@/components/admin/BookingsManager";
import { createServerSupabase } from "@/lib/supabase/server";
import type { BookingWithTrip } from "@/lib/types";

export default async function AdminBookingsPage() {
  const supabase = createServerSupabase()!;
  const [bookingsRes, tripsRes] = await Promise.all([
    supabase
      .from("bookings")
      .select("*, trips(id, title, date_label, start_date, slug, type)")
      .order("created_at", { ascending: false })
      .limit(1000)
      .returns<BookingWithTrip[]>(),
    supabase.from("trips").select("id, title, date_label, slug").order("start_date", { ascending: true, nullsFirst: false }),
  ]);
  if (bookingsRes.error) throw new Error(bookingsRes.error.message);

  return (
    <Suspense>
      <BookingsManager initialBookings={bookingsRes.data ?? []} trips={tripsRes.data ?? []} />
    </Suspense>
  );
}
