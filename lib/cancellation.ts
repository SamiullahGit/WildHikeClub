import { daysBetween } from "./dates";

/**
 * Member cancellation policy. Days are counted in Pakistan time, from today to
 * the departure date. Keep these numbers in step with cancel_my_booking() in
 * supabase/cancel-booking.sql, which enforces them in the database.
 *
 *   5+ days before departure  → full refund
 *   2–4 days before           → 75% back (25% fee)
 *   1 day before              → 50% back (50% fee)
 *   on the day of departure   → can't be cancelled online
 */
export type CancelTierId = "full" | "75" | "50" | "none";
export type CancelTier = { id: CancelTierId; minDays: number; refundPct: number };

export const CANCEL_TIERS: CancelTier[] = [
  { id: "full", minDays: 5, refundPct: 100 },
  { id: "75", minDays: 2, refundPct: 75 },
  { id: "50", minDays: 1, refundPct: 50 },
  { id: "none", minDays: 0, refundPct: 0 },
];

/** Today's date in Pakistan as "YYYY-MM-DD", whatever the visitor's own time zone. */
export function pakistanToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
}

/** Whole days until departure, or null for trips without a fixed start date. */
export function daysToDeparture(start: string | null | undefined, today = pakistanToday()): number | null {
  return start ? daysBetween(today, start) : null;
}

/** The tier that applies when cancelling with `daysLeft` days to go (no date = full refund). */
export function cancelTier(daysLeft: number | null): CancelTier {
  if (daysLeft === null) return CANCEL_TIERS[0];
  return CANCEL_TIERS.find((t) => daysLeft >= t.minDays) ?? CANCEL_TIERS[CANCEL_TIERS.length - 1];
}

/** What comes back and what the club keeps, in whole rupees. */
export function refundFor(amountPkr: number, tier: CancelTier) {
  const paid = Math.max(0, Math.round(amountPkr || 0));
  const back = Math.round((paid * tier.refundPct) / 100);
  return { paid, back, fee: paid - back };
}
