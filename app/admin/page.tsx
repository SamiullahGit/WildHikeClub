import { ArrowRight, CalendarClock, Clock, MessageSquare, RotateCcw, Wallet } from "lucide-react";
import Link from "next/link";
import { OverviewCharts, type OverviewData } from "@/components/admin/OverviewCharts";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { PageHeader } from "@/components/admin/ui";
import { refundDue } from "@/lib/cancellation";
import { formatDate } from "@/lib/dates";
import { formatMoney, formatPkr } from "@/lib/currency";
import { createServerSupabase } from "@/lib/supabase/server";
import { PAYMENT_STATUSES, type Booking, type BookingWithTrip } from "@/lib/types";

export default async function AdminOverviewPage() {
  const supabase = createServerSupabase()!;
  const today = new Date().toISOString().slice(0, 10);

  const [revenueRes, pendingCountRes, upcomingRes, openReqRes, recentRes, allBookingsRes, requestsRes, cancelledRes] = await Promise.all([
    supabase.from("bookings").select("amount_pkr").eq("payment_status", "approved"),
    supabase.from("bookings").select("id", { count: "exact", head: true }).eq("payment_status", "pending_verification"),
    supabase
      .from("trips")
      .select("id, title, date_label, start_date, seats_left, total_seats")
      .eq("is_published", true)
      .gte("start_date", today)
      .order("start_date"),
    supabase.from("custom_trip_requests").select("id", { count: "exact", head: true }).in("status", ["new", "quoted"]),
    supabase
      .from("bookings")
      .select("*, trips(id, title, date_label, start_date, slug, type)")
      .eq("payment_status", "pending_verification")
      .order("created_at", { ascending: true })
      .limit(8)
      .returns<BookingWithTrip[]>(),
    supabase.from("bookings").select("trip_id, payment_status, amount_pkr, seats_booked, created_at, trips(title)").limit(5000),
    supabase.from("custom_trip_requests").select("destination, status"),
    // select("*") so this still works before the refund columns exist (refundDue falls back to the admin note)
    supabase.from("bookings").select("*").eq("payment_status", "cancelled").returns<Booking[]>(),
  ]);

  const toRefund = (cancelledRes.data ?? []).map((b) => refundDue(b)).filter((r) => r !== null);
  const refundTotal = toRefund.reduce((sum, r) => sum + r.amount, 0);

  const chartData = buildOverviewData(
    today,
    (allBookingsRes.data ?? []) as unknown as ChartBooking[],
    upcomingRes.data ?? [],
    requestsRes.data ?? [],
  );

  const revenue = (revenueRes.data ?? []).reduce((sum, b) => sum + Number(b.amount_pkr || 0), 0);
  const upcoming = upcomingRes.data ?? [];
  const totalSeats = upcoming.reduce((s, t) => s + t.total_seats, 0);
  const filled = upcoming.reduce((s, t) => s + (t.total_seats - t.seats_left), 0);
  const fillRate = totalSeats ? Math.round((filled / totalSeats) * 100) : 0;
  const recent = recentRes.data ?? [];

  const kpis = [
    { label: "Total revenue", value: formatPkr(revenue), hint: "Approved bookings", icon: Wallet, href: "/admin/bookings?status=approved" },
    { label: "Pending verifications", value: String(pendingCountRes.count ?? 0), hint: "Receipts awaiting review", icon: Clock, href: "/admin/bookings?status=pending_verification", accent: (pendingCountRes.count ?? 0) > 0 },
    { label: "Upcoming departures", value: String(upcoming.length), hint: `${fillRate}% seat fill · ${filled}/${totalSeats} seats`, icon: CalendarClock, href: "/admin/trips", bar: fillRate },
    { label: "Open custom requests", value: String(openReqRes.count ?? 0), hint: "New + quoted", icon: MessageSquare, href: "/admin/custom-requests" },
  ];

  return (
    <>
      <PageHeader title="Overview" description="Bookings, seats and requests at a glance." />

      {(cancelledRes.data ?? []).length > 0 ? (
        <Link
          href="/admin/bookings?status=cancelled"
          className="mb-6 flex flex-wrap items-center gap-3 rounded-[20px] border border-accent px-5 py-4 no-underline"
          style={{ background: "color-mix(in srgb, var(--accent) 12%, var(--surface))" }}
        >
          <RotateCcw className="h-5 w-5 shrink-0" aria-hidden />
          <span className="flex-1">
            <strong>
              {(cancelledRes.data ?? []).length} cancelled booking{(cancelledRes.data ?? []).length === 1 ? "" : "s"} waiting for a refund
              {refundTotal > 0 ? `: ${formatPkr(refundTotal)} to send` : ""}
            </strong>
            <span className="block text-sm text-muted">Amounts follow the refund policy. Send each one, then mark it refunded.</span>
          </span>
          <span className="text-link inline-flex items-center gap-1 text-sm font-semibold">
            Open <ArrowRight className="h-4 w-4" aria-hidden />
          </span>
        </Link>
      ) : null}

      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(({ label, value, hint, icon: Icon, href, accent, bar }) => (
          <Link
            key={label}
            href={href}
            className={`group rounded-[20px] border bg-surface p-5 no-underline transition hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(16,20,18,.09)] ${accent ? "border-accent" : "border-line"}`}
          >
            <div className="flex items-center justify-between text-sm font-semibold text-muted">
              {label}
              <Icon className={`h-5 w-5 ${accent ? "text-accent" : "text-brand"}`} aria-hidden />
            </div>
            <div className="mt-2 font-display text-[30px] font-extrabold leading-none">{value}</div>
            {typeof bar === "number" ? (
              <div className="bar mt-3">
                <span style={{ width: `${bar}%` }} />
              </div>
            ) : null}
            <div className="mt-2 text-[13px] text-muted">{hint}</div>
          </Link>
        ))}
      </div>

      <OverviewCharts data={chartData} />

      <section className="mt-6 rounded-[20px] border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-lg">Payments awaiting review</h2>
            <p className="m-0 text-sm text-muted">Oldest first — approve to lock in seats.</p>
          </div>
          <Link href="/admin/bookings?status=pending_verification" className="text-link inline-flex items-center gap-1 text-sm">
            Open queue <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="m-0 p-8 text-center text-muted">All caught up — no payments waiting. 🎉</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-muted">
                  <th className="px-5 py-3 font-semibold">Booking</th>
                  <th className="px-5 py-3 font-semibold">Customer</th>
                  <th className="px-5 py-3 font-semibold">Trip</th>
                  <th className="px-5 py-3 font-semibold">Amount</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {recent.map((b) => (
                  <tr key={b.id} className="border-t border-line">
                    <td className="px-5 py-3">
                      <div className="font-bold">{b.booking_code}</div>
                      <div className="text-xs text-muted">{formatDate(b.created_at, true)}</div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="font-semibold">{b.customer_name}</div>
                      <div className="text-xs text-muted">{b.customer_phone}</div>
                    </td>
                    <td className="px-5 py-3">
                      <div>{b.trips?.title ?? "—"}</div>
                      <div className="text-xs text-muted">
                        {b.trips?.date_label} · {b.seats_booked} seat{b.seats_booked > 1 ? "s" : ""}
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="font-semibold">{formatPkr(Number(b.amount_pkr))}</div>
                      {b.currency_code !== "PKR" ? <div className="text-xs text-muted">{formatMoney(Number(b.amount_paid), b.currency_code)}</div> : null}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={b.payment_status} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link href={`/admin/bookings?review=${b.id}`} className="text-link text-sm">
                        Review →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

type ChartBooking = {
  trip_id: string;
  payment_status: BookingWithTrip["payment_status"];
  amount_pkr: number;
  seats_booked: number;
  created_at: string;
  trips: { title: string } | null;
};

/** Aggregates raw rows into plain numbers for the overview charts. */
function buildOverviewData(
  today: string,
  bookings: ChartBooking[],
  upcoming: { id: string; title: string; date_label: string; start_date: string | null; seats_left: number; total_seats: number }[],
  requests: { destination: string; status: string }[],
): OverviewData {
  // Weekly revenue — last 8 weeks, Monday-based
  const now = new Date(`${today}T00:00:00`);
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const start = new Date(monday);
    start.setDate(monday.getDate() - (7 - i) * 7); // i = 7 → this week, i = 0 → 7 weeks ago
    return { start: iso(start), revenue: 0, bookings: 0 };
  });
  const approved = bookings.filter((b) => b.payment_status === "approved");
  for (const b of approved) {
    const day = b.created_at.slice(0, 10);
    for (let i = weeks.length - 1; i >= 0; i--) {
      if (day >= weeks[i].start) {
        const end = new Date(`${weeks[i].start}T00:00:00`);
        end.setDate(end.getDate() + 7);
        if (day < iso(end)) {
          weeks[i].revenue += Number(b.amount_pkr || 0);
          weeks[i].bookings += 1;
        }
        break;
      }
    }
  }

  // Pipeline by payment status
  const pipeline = PAYMENT_STATUSES.map((status) => {
    const rows = bookings.filter((b) => b.payment_status === status);
    return { status, count: rows.length, amount: rows.reduce((s, b) => s + Number(b.amount_pkr || 0), 0) };
  });

  // Seat fill for the next 8 departures
  const seatFill = upcoming
    .filter((t) => t.start_date)
    .slice(0, 8)
    .map((t) => ({
      id: t.id,
      title: t.title,
      dateLabel: t.date_label,
      startDate: t.start_date as string,
      booked: t.total_seats - t.seats_left,
      total: t.total_seats,
    }));

  // Top trips by approved revenue
  const byTrip = new Map<string, { id: string; title: string; revenue: number; seats: number }>();
  for (const b of approved) {
    const cur = byTrip.get(b.trip_id) ?? { id: b.trip_id, title: b.trips?.title ?? "Trip", revenue: 0, seats: 0 };
    cur.revenue += Number(b.amount_pkr || 0);
    cur.seats += b.seats_booked;
    byTrip.set(b.trip_id, cur);
  }
  const topTrips = Array.from(byTrip.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 5);

  // Custom-trip demand by destination
  const byDest = new Map<string, { destination: string; count: number; open: number }>();
  for (const r of requests) {
    const cur = byDest.get(r.destination) ?? { destination: r.destination, count: 0, open: 0 };
    cur.count += 1;
    if (r.status === "new" || r.status === "quoted") cur.open += 1;
    byDest.set(r.destination, cur);
  }
  const demand = Array.from(byDest.values()).sort((a, b) => b.count - a.count).slice(0, 6);

  // How long the oldest pending payment has waited
  const pendings = bookings.filter((b) => b.payment_status === "pending_verification").map((b) => new Date(b.created_at).getTime());
  const oldestPendingHours = pendings.length ? Math.max(0, Math.round((Date.now() - Math.min(...pendings)) / 3_600_000)) : null;

  return { today, weekly: weeks, pipeline, seatFill, topTrips, demand, oldestPendingHours };
}
