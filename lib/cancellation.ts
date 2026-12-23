import { daysBetween } from "./dates";
import type { RefundMethod } from "./types";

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

export type RefundDue = { pct: number; amount: number; fee: number; days: number | null };

/**
 * The refund a member's cancellation is owed, for the admin. Uses the columns
 * cancel_my_booking() fills; for bookings cancelled before those columns
 * existed it reads the "Refund due: 75% = Rs 3,375" line from the admin note.
 * Returns null when no refund figure was recorded.
 */
export function refundDue(b: {
  amount_pkr: number;
  refund_pct?: number | null;
  refund_due_pkr?: number | null;
  cancel_days_before?: number | null;
  admin_notes?: string | null;
}): RefundDue | null {
  const paid = Math.round(Number(b.amount_pkr) || 0);
  if (b.refund_due_pkr != null && b.refund_pct != null) {
    const amount = Math.round(Number(b.refund_due_pkr));
    return { pct: b.refund_pct, amount, fee: Math.max(0, paid - amount), days: b.cancel_days_before ?? null };
  }
  const m = b.admin_notes?.match(/Refund due: (\d+)% = Rs ([\d,]+)/);
  if (!m) return null;
  const amount = Number(m[2].replace(/,/g, ""));
  const days = b.admin_notes?.match(/Cancelled by member (\d+) day\(s\) before departure/);
  return { pct: Number(m[1]), amount, fee: Math.max(0, paid - amount), days: days ? Number(days[1]) : null };
}

/** What comes back and what the club keeps, in whole rupees. */
export function refundFor(amountPkr: number, tier: CancelTier) {
  const paid = Math.max(0, Math.round(amountPkr || 0));
  const back = Math.round((paid * tier.refundPct) / 100);
  return { paid, back, fee: paid - back };
}

/* ------------------------------------------------------------------ */
/* Refund account: where a member wants their refund sent.            */
/* ------------------------------------------------------------------ */

export const REFUND_METHODS: RefundMethod[] = ["jazzcash", "easypaisa", "bank"];
export const WALLET_LABEL: Record<Exclude<RefundMethod, "bank">, string> = { jazzcash: "JazzCash", easypaisa: "Easypaisa" };

export type RefundAccount = { method: RefundMethod; bank: string | null; name: string; number: string };
export type RefundAccountErrors = Partial<Record<"bank" | "name" | "number", true>>;

/**
 * Tidies and checks what the member typed (the same rules as
 * cancel_my_booking()): wallets need an 11-digit 03XXXXXXXXX number,
 * bank accounts a bank name and an 8–34 character account number or IBAN.
 */
export function checkRefundAccount(method: RefundMethod, bank: string, name: string, number: string) {
  let num = number.replace(/[\s-]/g, "").toUpperCase();
  if (method !== "bank") num = num.replace(/^(\+?92|0092)/, "0");
  const errors: RefundAccountErrors = {};
  if (name.trim().length < 2) errors.name = true;
  if (method === "bank") {
    if (!bank.trim()) errors.bank = true;
    if (!/^[A-Z0-9]{8,34}$/.test(num)) errors.number = true;
  } else if (!/^03\d{9}$/.test(num)) {
    errors.number = true;
  }
  const account: RefundAccount = { method, bank: method === "bank" ? bank.trim() : null, name: name.trim(), number: num };
  return { account, errors, ok: Object.keys(errors).length === 0 };
}

/** "JazzCash", "Easypaisa" or "Meezan Bank" (falls back to "Bank"). */
export function refundAccountLabel(a: Pick<RefundAccount, "method" | "bank">): string {
  return a.method === "bank" ? a.bank || "Bank" : WALLET_LABEL[a.method];
}

/** One line for notes and messages: "JazzCash · Sami Khan · 03001234567". */
export function refundAccountLine(a: RefundAccount): string {
  return `${a.method === "bank" ? `Bank (${a.bank ?? ""})` : WALLET_LABEL[a.method]} · ${a.name} · ${a.number}`;
}

/**
 * The account a cancelled booking's refund goes to: from the booking's
 * columns, or from the "Send refund to: …" line in the admin note.
 */
export function refundAccount(b: {
  refund_method?: RefundMethod | null;
  refund_bank?: string | null;
  refund_account_name?: string | null;
  refund_account_number?: string | null;
  admin_notes?: string | null;
}): RefundAccount | null {
  if (b.refund_method && b.refund_account_number) {
    return { method: b.refund_method, bank: b.refund_bank ?? null, name: b.refund_account_name ?? "", number: b.refund_account_number };
  }
  const m = b.admin_notes?.match(/Send refund to: (JazzCash|Easypaisa|Bank \(([^)]*)\)) · (.+?) · ([A-Z0-9+]+)/);
  if (!m) return null;
  const method: RefundMethod = m[1] === "JazzCash" ? "jazzcash" : m[1] === "Easypaisa" ? "easypaisa" : "bank";
  return { method, bank: method === "bank" ? m[2] ?? null : null, name: m[3], number: m[4] };
}
