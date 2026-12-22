import type { CustomRequestStatus, PaymentStatus } from "@/lib/types";

const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  pending_verification: "Pending verification",
  approved: "Approved",
  rejected: "Rejected",
  refunded: "Refunded",
  cancelled: "Cancelled by member",
};

const STYLES: Record<string, string> = {
  pending_verification: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  approved: "bg-emerald-600/15 text-emerald-800 dark:text-emerald-300",
  rejected: "bg-red-600/15 text-red-800 dark:text-red-300",
  refunded: "bg-slate-500/15 text-slate-700 dark:text-slate-300",
  cancelled: "bg-orange-600/15 text-orange-800 dark:text-orange-300",
  new: "bg-sky-600/15 text-sky-800 dark:text-sky-300",
  quoted: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  confirmed: "bg-emerald-600/15 text-emerald-800 dark:text-emerald-300",
  archived: "bg-slate-500/15 text-slate-700 dark:text-slate-300",
};

export function paymentStatusLabel(s: PaymentStatus) {
  return PAYMENT_LABELS[s];
}

export function StatusBadge({ status }: { status: PaymentStatus | CustomRequestStatus }) {
  const label = status in PAYMENT_LABELS ? PAYMENT_LABELS[status as PaymentStatus] : status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${STYLES[status] ?? ""}`}>
      {label}
    </span>
  );
}
