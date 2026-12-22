"use client";

import { Banknote, Gauge, MapPinned, PieChart, Trophy } from "lucide-react";
import Link from "next/link";
import { formatPkr } from "@/lib/currency";
import type { PaymentStatus } from "@/lib/types";
import { AreaChart, ChartCard, Donut, Insights, ProgressList, RankList, STATUS_VIZ, type Insight } from "./Charts";

export type OverviewData = {
  today: string;
  weekly: { start: string; revenue: number; bookings: number }[];
  pipeline: { status: PaymentStatus; count: number; amount: number }[];
  seatFill: { id: string; title: string; dateLabel: string; startDate: string; booked: number; total: number }[];
  topTrips: { id: string; title: string; revenue: number; seats: number }[];
  demand: { destination: string; count: number; open: number }[];
  oldestPendingHours: number | null;
};

const fmtDay = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const compactPkr = (v: number) => (v >= 1_000_000 ? `Rs ${+(v / 1_000_000).toFixed(1)}M` : v >= 1000 ? `Rs ${+(v / 1000).toFixed(v >= 10_000 ? 0 : 1)}k` : `Rs ${v}`);
const daysUntil = (from: string, to: string) => Math.round((new Date(`${to}T00:00:00`).getTime() - new Date(`${from}T00:00:00`).getTime()) / 86_400_000);
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

/** Decision-support charts for the admin overview. */
export function OverviewCharts({ data }: { data: OverviewData }) {
  const insights = buildInsights(data);

  const prev4 = data.weekly.slice(0, 4).reduce((s, w) => s + w.revenue, 0);
  const last4 = data.weekly.slice(-4).reduce((s, w) => s + w.revenue, 0);
  const change = prev4 > 0 ? Math.round(((last4 - prev4) / prev4) * 100) : null;
  const totalPipeline = data.pipeline.reduce((s, p) => s + p.count, 0);
  // Order slices so the donut reads approved → pending → rejected → refunded.
  const order: PaymentStatus[] = ["approved", "pending_verification", "rejected", "refunded", "cancelled"];
  const pipeline = order.map((s) => data.pipeline.find((p) => p.status === s) ?? { status: s, count: 0, amount: 0 });

  return (
    <>
      <Insights items={insights} />

      <div className="viz-grid-2">
        <ChartCard
          title="Revenue"
          subtitle="Approved bookings per week, by booking date"
          icon={Banknote}
          headline={
            <>
              <b>{formatPkr(last4)}</b>
              <span>last 4 weeks</span>
              {change !== null ? (
                <span className={`viz-trend ${change >= 0 ? "up" : "down"}`}>
                  {change >= 0 ? "▲" : "▼"} {Math.abs(change)}% <small>vs previous 4</small>
                </span>
              ) : null}
            </>
          }
          table={{ columns: ["Week starting", "Revenue", "Approved bookings"], rows: data.weekly.map((w) => [fmtDay(w.start), formatPkr(w.revenue), w.bookings]) }}
        >
          <AreaChart
            data={data.weekly.map((w) => ({
              key: w.start,
              label: fmtDay(w.start),
              value: w.revenue,
              tooltip: `Week of ${fmtDay(w.start)} · ${w.bookings} approved booking${w.bookings === 1 ? "" : "s"}`,
            }))}
            formatAxis={compactPkr}
            formatValue={formatPkr}
            empty="No approved revenue in the last 8 weeks yet."
          />
        </ChartCard>

        <ChartCard
          title="Payment pipeline"
          subtitle="Every booking by payment status"
          icon={PieChart}
          table={{ columns: ["Status", "Bookings", "Value"], rows: pipeline.map((p) => [STATUS_VIZ[p.status].label, p.count, formatPkr(p.amount)]) }}
        >
          <Donut
            centerLabel={totalPipeline === 1 ? "booking" : "bookings"}
            slices={pipeline.map((p) => ({
              key: p.status,
              label: STATUS_VIZ[p.status].label,
              value: p.count,
              color: STATUS_VIZ[p.status].color,
              icon: STATUS_VIZ[p.status].icon,
              detail: formatPkr(p.amount),
            }))}
          />
          <p className="viz-foot">
            <Link className="text-link" href="/admin/bookings?status=pending_verification">
              Review pending payments →
            </Link>
          </p>
        </ChartCard>

        <ChartCard
          wide
          title="Seat fill — upcoming departures"
          subtitle="Booked seats vs. capacity, soonest first"
          icon={Gauge}
          table={{
            columns: ["Trip", "Departs", "Booked", "Capacity", "Fill"],
            rows: data.seatFill.map((s) => [s.title, s.dateLabel, s.booked, s.total, `${pct(s.booked, s.total)}%`]),
          }}
        >
          <ProgressList
            empty="No upcoming departures."
            rows={data.seatFill.map((s) => {
              const p = pct(s.booked, s.total);
              const soon = daysUntil(data.today, s.startDate) <= 21;
              return {
                key: s.id,
                label: s.title,
                sublabel: `${s.dateLabel} · ${s.total - s.booked} seat${s.total - s.booked === 1 ? "" : "s"} left`,
                value: s.booked,
                max: s.total,
                valueLabel: `${p}%`,
                tooltip: `${s.title} (${s.dateLabel}): ${s.booked} of ${s.total} seats booked (${p}%)`,
                flag: p >= 90 ? { text: "Almost full", tone: "good" as const } : soon && p < 40 ? { text: "Low fill", tone: "warning" as const } : undefined,
              };
            })}
          />
        </ChartCard>

        <ChartCard
          title="Top trips by revenue"
          subtitle="Approved bookings, all time"
          icon={Trophy}
          table={{ columns: ["Trip", "Revenue", "Seats sold"], rows: data.topTrips.map((t) => [t.title, formatPkr(t.revenue), t.seats]) }}
        >
          <RankList
            empty="No approved bookings yet."
            rows={data.topTrips.map((t) => ({
              key: t.id,
              label: t.title,
              meta: `${t.seats} seat${t.seats === 1 ? "" : "s"} sold`,
              value: t.revenue,
              valueLabel: compactPkr(t.revenue),
              tooltip: `${t.title}: ${formatPkr(t.revenue)} from ${t.seats} seat${t.seats === 1 ? "" : "s"}`,
            }))}
          />
        </ChartCard>

        <ChartCard
          title="Custom trip demand"
          subtitle="Group requests by destination"
          icon={MapPinned}
          table={{ columns: ["Destination", "Requests", "Still open"], rows: data.demand.map((d) => [d.destination, d.count, d.open]) }}
        >
          <RankList
            empty="No custom trip requests yet."
            rows={data.demand.map((d) => ({
              key: d.destination,
              label: d.destination,
              meta: d.open ? `${d.open} still open` : "All answered",
              value: d.count,
              valueLabel: `${d.count} request${d.count === 1 ? "" : "s"}`,
              tooltip: `${d.destination}: ${d.count} request${d.count === 1 ? "" : "s"}, ${d.open} still open`,
            }))}
          />
          <p className="viz-foot">
            <Link className="text-link" href="/admin/custom-requests">
              Open custom quotes →
            </Link>
          </p>
        </ChartCard>
      </div>
    </>
  );
}

/** Turn the numbers into a short, prioritised to-do list for the admin. */
function buildInsights(d: OverviewData): Insight[] {
  const out: Insight[] = [];

  const pending = d.pipeline.find((p) => p.status === "pending_verification");
  if (pending && pending.count > 0) {
    const waited = d.oldestPendingHours;
    out.push({
      tone: "warning",
      text: (
        <>
          <strong>
            {pending.count} payment{pending.count === 1 ? "" : "s"} waiting
          </strong>{" "}
          ({formatPkr(pending.amount)}){waited !== null ? ` · oldest ${waited < 24 ? `${waited}h` : `${Math.round(waited / 24)} days`} ago` : ""}.{" "}
          <Link className="text-link" href="/admin/bookings?status=pending_verification">
            Review →
          </Link>
        </>
      ),
    });
  }

  for (const s of d.seatFill) {
    const p = pct(s.booked, s.total);
    const days = daysUntil(d.today, s.startDate);
    if (days <= 21 && p < 40) {
      out.push({
        tone: "warning",
        text: (
          <>
            <strong>{s.title}</strong> leaves {days <= 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`} at only <strong>{p}% full</strong> — promote it or offer a group discount.
          </>
        ),
      });
    } else if (p >= 90) {
      out.push({
        tone: "good",
        text: (
          <>
            <strong>{s.title}</strong> is <strong>{p}% full</strong> — consider a second departure.
          </>
        ),
      });
    }
  }

  const topDemand = d.demand[0];
  if (topDemand && topDemand.count >= 2) {
    out.push({
      tone: "info",
      text: (
        <>
          <strong>{topDemand.destination}</strong> is the most requested custom trip ({topDemand.count} requests) — schedule a group departure.
        </>
      ),
    });
  }

  const prev = d.weekly.slice(0, 4).reduce((s, w) => s + w.revenue, 0);
  const last = d.weekly.slice(-4).reduce((s, w) => s + w.revenue, 0);
  if (prev > 0) {
    const change = Math.round(((last - prev) / prev) * 100);
    if (Math.abs(change) >= 10) {
      out.push({
        tone: change > 0 ? "good" : "warning",
        text: (
          <>
            Revenue is <strong>{change > 0 ? "up" : "down"} {Math.abs(change)}%</strong> over the last 4 weeks ({formatPkr(last)}).
          </>
        ),
      });
    }
  }

  return out.slice(0, 6);
}
