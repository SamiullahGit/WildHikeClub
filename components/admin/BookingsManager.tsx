"use client";

import { Check, Copy, Download, ExternalLink, FileText, Loader2, Mail, RotateCcw, Search, X, XCircle } from "lucide-react";
import { useWait } from "../WaitOverlay";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { notifyBookingStatus, revalidatePublicSite } from "@/app/admin/actions";
import { refundAccount, refundAccountLabel, refundDue } from "@/lib/cancellation";
import { whatsappLink } from "@/lib/config";
import { formatMoney, formatPkr } from "@/lib/currency";
import { requireBrowserClient } from "@/lib/supabase/client";
import { ADMIN_NEXT_STATUS, type Booking, type BookingWithTrip, type PaymentStatus, type Trip } from "@/lib/types";
import { useToast } from "../Toast";
import { StatusBadge } from "./StatusBadge";
import { EmptyState, PageHeader, Tabs, btn, card, formatDate } from "./ui";

type TripOption = Pick<Trip, "id" | "title" | "date_label" | "slug">;
type StatusFilter = "all" | PaymentStatus;

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending_verification", label: "Pending Verification" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "refunded", label: "Refunded" },
  { value: "cancelled", label: "Cancelled" },
];

export function BookingsManager({ initialBookings, trips }: { initialBookings: BookingWithTrip[]; trips: TripOption[] }) {
  const params = useSearchParams();
  const initialStatus = (params.get("status") as StatusFilter | null) ?? "all";
  const [bookings, setBookings] = useState(initialBookings);
  const [status, setStatus] = useState<StatusFilter>(STATUS_OPTIONS.some((o) => o.value === initialStatus) ? initialStatus : "all");
  const [tripId, setTripId] = useState(params.get("trip") ?? "all");
  const [query, setQuery] = useState("");
  const [reviewId, setReviewId] = useState<string | null>(params.get("review"));
  const toast = useToast();

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookings.filter(
      (b) =>
        (status === "all" || b.payment_status === status) &&
        (tripId === "all" || b.trip_id === tripId) &&
        (!q || `${b.customer_name} ${b.customer_phone} ${b.booking_code} ${b.customer_email}`.toLowerCase().includes(q)),
    );
  }, [bookings, status, tripId, query]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: 0 };
    for (const b of bookings) {
      if (tripId !== "all" && b.trip_id !== tripId) continue;
      c.all++;
      c[b.payment_status] = (c[b.payment_status] ?? 0) + 1;
    }
    return c;
  }, [bookings, tripId]);

  const reviewing = bookings.find((b) => b.id === reviewId) ?? null;

  const exportCsv = () => {
    if (tripId === "all") {
      toast({ title: "Pick a trip first", description: "Manifests are exported per departure.", variant: "info" });
      return;
    }
    const trip = trips.find((t) => t.id === tripId);
    const rows = bookings.filter((b) => b.trip_id === tripId && (b.payment_status === "approved" || b.payment_status === "pending_verification"));
    const header = ["#", "Booking code", "Name", "Phone", "Email", "Seats", "Payment status", "Amount (PKR)", "Paid currency", "Amount paid", "Transaction ref", "Booked at", "Attended"];
    const esc = (v: string | number | null) => {
      const s = v === null ? "" : String(v);
      // Quote and neutralise spreadsheet formula injection.
      const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const lines = [
      header.map(esc).join(","),
      ...rows.map((b, i) =>
        [i + 1, b.booking_code, b.customer_name, b.customer_phone, b.customer_email, b.seats_booked, b.payment_status, b.amount_pkr, b.currency_code, b.amount_paid, b.transaction_ref, new Date(b.created_at).toISOString(), ""]
          .map(esc)
          .join(","),
      ),
    ];
    const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `manifest-${trip?.slug ?? "trip"}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Manifest exported", description: `${rows.length} booking(s) · ${rows.reduce((s, b) => s + b.seats_booked, 0)} seat(s)` });
  };

  const onUpdated = (updated: Booking) => {
    setBookings((xs) => xs.map((x) => (x.id === updated.id ? { ...x, ...updated } : x)));
  };

  return (
    <>
      <PageHeader
        title="Bookings & Payments"
        description="Verify Raast / bank receipts, approve seats, and export guide manifests."
        actions={
          <button type="button" className={btn.ghost} onClick={exportCsv}>
            <Download className="h-4 w-4" /> Export manifest (CSV)
          </button>
        }
      />

      <div className="mb-4 flex flex-col gap-3">
        <Tabs value={status} onChange={setStatus} options={STATUS_OPTIONS.map((o) => ({ ...o, count: counts[o.value] ?? 0 }))} />
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, phone or booking code…" aria-label="Search bookings" className="!pl-10" />
          </div>
          <select value={tripId} onChange={(e) => setTripId(e.target.value)} aria-label="Filter by trip" className="!w-auto max-w-full">
            <option value="all">All trips</option>
            {trips.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title} — {t.date_label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState>No bookings match these filters.</EmptyState>
      ) : (
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-muted">
                <th className="px-4 py-3 font-semibold">Booking</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Trip</th>
                <th className="px-4 py-3 font-semibold">Amount</th>
                <th className="px-4 py-3 font-semibold">Method</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {list.map((b) => (
                <tr key={b.id} className="cursor-pointer border-t border-line hover:bg-bg" onClick={() => setReviewId(b.id)}>
                  <td className="px-4 py-3">
                    <div className="font-bold">{b.booking_code}</div>
                    <div className="text-xs text-muted">{formatDate(b.created_at, true)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold">{b.customer_name}</div>
                    <div className="text-xs text-muted">{b.customer_phone}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div>{b.trips?.title ?? "—"}</div>
                    <div className="text-xs text-muted">
                      {b.trips?.date_label} · {b.seats_booked} seat{b.seats_booked > 1 ? "s" : ""}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold">{formatPkr(Number(b.amount_pkr))}</div>
                    {b.currency_code !== "PKR" ? <div className="text-xs text-muted">{formatMoney(Number(b.amount_paid), b.currency_code)}</div> : null}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {b.payment_method === "raast_bank" ? "Raast / Bank" : "Intl card"}
                    {b.payment_proof_url ? <FileText className="ml-1 inline h-3.5 w-3.5 text-brand" aria-label="Receipt attached" /> : null}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={b.payment_status} />
                    <RefundLine b={b} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" className="text-link border-0 bg-transparent text-sm" onClick={(e) => { e.stopPropagation(); setReviewId(b.id); }}>
                      Review →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {reviewing ? <ReviewDrawer booking={reviewing} onClose={() => setReviewId(null)} onUpdated={onUpdated} /> : null}
    </>
  );
}

/** Under the status badge: how much a cancelled booking is owed (or was refunded). */
function RefundLine({ b }: { b: BookingWithTrip }) {
  if (b.payment_status !== "cancelled" && b.payment_status !== "refunded") return null;
  const r = refundDue(b);
  if (b.payment_status === "refunded") {
    return r ? <div className="mt-1 text-xs text-muted">Refunded {formatPkr(r.amount)}</div> : null;
  }
  const a = refundAccount(b);
  return (
    <div className="mt-1 text-xs">
      <div className="whitespace-nowrap font-bold">
        {r ? <>Refund due: {formatPkr(r.amount)}</> : <span className="font-semibold text-muted">Refund: see notes</span>}
      </div>
      {a ? <div className="whitespace-nowrap text-muted">to {refundAccountLabel(a)}</div> : null}
    </div>
  );
}

/** A value the admin needs to paste into their banking app, with a one-click copy. */
function CopyValue({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  const toast = useToast();
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="m-0 flex items-center gap-2">
        <span className={`font-semibold ${mono ? "font-mono" : ""}`} style={{ overflowWrap: "anywhere" }}>{value}</span>
        <button
          type="button"
          className={btn.icon}
          aria-label={`Copy ${label.toLowerCase()}`}
          title="Copy"
          onClick={() =>
            navigator.clipboard
              ?.writeText(value)
              .then(() => toast({ title: `${label} copied` }))
              .catch(() => undefined)
          }
        >
          <Copy className="h-4 w-4" />
        </button>
      </dd>
    </>
  );
}

/** Drawer box for cancelled / refunded bookings: the amount to send, worked out from the refund policy. */
function RefundBox({ b }: { b: BookingWithTrip }) {
  if (b.payment_status !== "cancelled" && b.payment_status !== "refunded") return null;
  const r = refundDue(b);
  const refunded = b.payment_status === "refunded";
  if (!r) {
    if (refunded) return null;
    return (
      <div className="rounded-xl border border-line p-4">
        <p className="m-0 font-bold">Cancelled by the member</p>
        <p className="m-0 mt-1 text-muted">No refund amount was recorded for this booking. Check the admin notes below.</p>
      </div>
    );
  }
  const paid = formatPkr(Number(b.amount_pkr));
  const when = r.days === null ? null : `cancelled ${r.days} day${r.days === 1 ? "" : "s"} before departure`;
  const a = refundAccount(b);
  return (
    <div className="rounded-xl border border-accent p-4" style={{ background: "color-mix(in srgb, var(--accent) 12%, var(--surface))" }}>
      <p className="m-0 text-xs font-bold uppercase tracking-wide text-muted">{refunded ? "Refunded" : "Refund due to the member"}</p>
      <p className="m-0 font-display text-[28px] font-extrabold leading-tight">{formatPkr(r.amount)}</p>
      <p className="m-0 mt-1 text-muted">
        {r.pct === 100 ? `Full refund of ${paid}` : `${r.pct}% of ${paid} paid · ${formatPkr(r.fee)} cancellation fee kept`}
        {when ? ` · ${when}` : ""}
      </p>
      <div className="mt-3 rounded-lg border border-line bg-surface p-3">
        <p className="m-0 mb-2 text-xs font-bold uppercase tracking-wide text-muted">{refunded ? "Sent to" : "Send to"}</p>
        {a ? (
          <dl className="m-0 grid grid-cols-[110px_1fr] items-center gap-x-3 gap-y-1.5">
            <dt className="text-muted">{a.method === "bank" ? "Bank" : "Wallet"}</dt>
            <dd className="m-0 font-semibold">{refundAccountLabel(a)}</dd>
            <CopyValue label="Account name" value={a.name} />
            <CopyValue label={a.method === "bank" ? "Account / IBAN" : "Mobile number"} value={a.number} mono />
            <CopyValue label="Amount" value={String(r.amount)} />
          </dl>
        ) : (
          <p className="m-0 text-muted">The member didn&apos;t give a refund account. Ask them on WhatsApp where to send it.</p>
        )}
      </div>
      {refunded ? null : (
        <p className="m-0 mt-2">
          Send this amount to the member, then press <strong>Mark refunded</strong> so they get an email.
          {b.payment_proof_url || b.transaction_ref ? null : " There is no receipt on this booking, so check the payment arrived first."}
        </p>
      )}
    </div>
  );
}

function ReviewDrawer({ booking: b, onClose, onUpdated }: { booking: BookingWithTrip; onClose: () => void; onUpdated: (b: Booking) => void }) {
  const router = useRouter();
  const toast = useToast();
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [proofLoading, setProofLoading] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<PaymentStatus | null>(null);
  const [emailCustomer, setEmailCustomer] = useState(true);
  const wait = useWait();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    setProofUrl(null);
    setNote("");
    if (!b.payment_proof_url) return;
    setProofLoading(true);
    requireBrowserClient()
      .storage.from("payment-proofs")
      .createSignedUrl(b.payment_proof_url, 60 * 10)
      .then(({ data }) => setProofUrl(data?.signedUrl ?? null))
      .finally(() => setProofLoading(false));
  }, [b.id, b.payment_proof_url]);

  const isPdf = b.payment_proof_url?.toLowerCase().endsWith(".pdf");
  const allowed = ADMIN_NEXT_STATUS[b.payment_status];

  const act = async (next: PaymentStatus) => {
    const supabase = requireBrowserClient();
    if (!ADMIN_NEXT_STATUS[b.payment_status].includes(next)) return;
    if (next === "rejected" && !note.trim()) {
      toast({ title: "Add a reason", description: "A rejection reason is required so the customer can be told why.", variant: "error" });
      return;
    }
    setBusy(next);
    const willEmail = emailCustomer && (next === "approved" || next === "rejected" || next === "refunded");
    const verb = next === "approved" ? "Approving payment…" : next === "rejected" ? "Rejecting payment…" : "Updating booking…";
    wait.start({
      title: verb,
      steps: [
        ...(next === "approved" ? ["Checking seats are still free", "Confirming the booking"] : ["Saving the new status", "Updating seat counts"]),
        ...(willEmail ? ["Emailing the customer"] : []),
      ],
    });
    const res =
      next === "approved"
        ? await supabase.rpc("approve_booking", { p_booking_id: b.id })
        : next === "rejected"
          ? await supabase.rpc("reject_booking", { p_booking_id: b.id, p_reason: note.trim() })
          : await supabase.rpc("set_booking_status", { p_booking_id: b.id, p_status: next, p_note: note.trim() || null });
    if (res.error) {
      setBusy(null);
      wait.stop();
      toast({ title: "Action failed", description: res.error.message, variant: "error" });
      return;
    }
    onUpdated(res.data);
    // The status is saved either way; the email is a follow-up, so its failure is reported separately.
    const mail = willEmail ? await notifyBookingStatus(b.id, note.trim() || null).catch(() => ({ sent: false as const, error: "Couldn't reach the server." })) : null;
    setBusy(null);
    wait.stop();
    toast({
      title: next === "approved" ? "Payment approved" : next === "rejected" ? "Payment rejected" : next === "refunded" ? "Marked as refunded" : "Moved back to pending",
      description: `${b.booking_code} · ${b.customer_name}${mail?.sent ? ` · Email sent to ${mail.to}` : ""}`,
    });
    if (mail && !mail.sent) {
      toast({ title: "Customer wasn't emailed", description: `${mail.error} Let them know on WhatsApp instead.`, variant: "error" });
    }
    setNote("");
    router.refresh();
    revalidatePublicSite().catch(() => undefined);
  };

  const waMsg =
    b.payment_status === "approved"
      ? `Hi ${b.customer_name}, your WILD booking ${b.booking_code} for ${b.trips?.title} (${b.trips?.date_label}) is confirmed! ✅ See you on the trail.`
      : b.payment_status === "rejected"
        ? `Hi ${b.customer_name}, we couldn't verify the payment for WILD booking ${b.booking_code}. ${b.admin_notes ?? ""}`
        : b.payment_status === "cancelled"
          ? `Hi ${b.customer_name}, we've received the cancellation of WILD booking ${b.booking_code} for ${b.trips?.title}. ${refundDue(b) ? `Under our policy you're due a refund of ${formatPkr(refundDue(b)!.amount)}, which we'll send shortly${refundAccount(b) ? ` to your ${refundAccountLabel(refundAccount(b)!)} account ${refundAccount(b)!.number}` : ". Please reply with the account we should send it to"}.` : "We'll send any refund due under our policy shortly."}`
          : `Hi ${b.customer_name}, regarding your WILD booking ${b.booking_code} for ${b.trips?.title}…`;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="drawerTitle">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <aside className="absolute inset-y-0 right-0 flex w-[min(520px,100vw)] flex-col bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <h2 id="drawerTitle" className="text-xl">{b.booking_code}</h2>
            <p className="m-0 text-sm text-muted">{formatDate(b.created_at, true)}</p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={b.payment_status} />
            <button type="button" className={btn.icon} onClick={onClose} aria-label="Close">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-sm">
          <RefundBox b={b} />
          <dl className="m-0 grid grid-cols-[120px_1fr] gap-x-3 gap-y-2">
            <dt className="text-muted">Customer</dt>
            <dd className="m-0 font-semibold">{b.customer_name}</dd>
            <dt className="text-muted">Phone</dt>
            <dd className="m-0">
              <a href={whatsappLink(b.customer_phone, waMsg)} target="_blank" rel="noopener noreferrer" className="text-link inline-flex items-center gap-1 p-0">
                {b.customer_phone} <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </dd>
            <dt className="text-muted">Email</dt>
            <dd className="m-0 break-all">
              <a href={`mailto:${b.customer_email}`}>{b.customer_email}</a>
            </dd>
            <dt className="text-muted">Trip</dt>
            <dd className="m-0">
              {b.trips?.title ?? "—"}
              <div className="text-xs text-muted">{b.trips?.date_label}</div>
            </dd>
            <dt className="text-muted">Seats</dt>
            <dd className="m-0">{b.seats_booked}</dd>
            <dt className="text-muted">Amount</dt>
            <dd className="m-0">
              <strong>{formatPkr(Number(b.amount_pkr))}</strong>
              {b.currency_code !== "PKR" ? <span className="text-muted"> · {formatMoney(Number(b.amount_paid), b.currency_code)} quoted</span> : null}
            </dd>
            <dt className="text-muted">Method</dt>
            <dd className="m-0">{b.payment_method === "raast_bank" ? "Raast / bank transfer" : "International card (send pay link)"}</dd>
            <dt className="text-muted">Txn reference</dt>
            <dd className="m-0 font-mono">{b.transaction_ref || "—"}</dd>
            {b.admin_notes ? (
              <>
                <dt className="text-muted">Admin notes</dt>
                <dd className="m-0 whitespace-pre-wrap">{b.admin_notes}</dd>
              </>
            ) : null}
          </dl>

          <div>
            <h3 className="mb-2 text-base">Payment receipt</h3>
            {!b.payment_proof_url ? (
              <p className="m-0 rounded-xl border border-dashed border-line p-4 text-muted">No receipt uploaded{b.transaction_ref ? " — verify using the transaction reference." : "."}</p>
            ) : proofLoading ? (
              <div className="sk h-64" />
            ) : !proofUrl ? (
              <p className="m-0 text-[var(--danger)]">Couldn&apos;t load the receipt (check storage policies).</p>
            ) : isPdf ? (
              <a href={proofUrl} target="_blank" rel="noopener noreferrer" className={btn.ghost}>
                <FileText className="h-4 w-4" /> Open PDF receipt
              </a>
            ) : (
              <a href={proofUrl} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border border-line" title="Open full size">
                <img src={proofUrl} alt={`Receipt for ${b.booking_code}`} className="block max-h-[420px] w-full bg-black/5 object-contain" />
              </a>
            )}
          </div>

          {allowed.length ? (
            <div>
              <label htmlFor="adminNote" className="mb-1.5 block font-bold">
                Note / rejection reason
              </label>
              <textarea id="adminNote" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Amount received doesn't match, please resend receipt" aria-describedby="adminNoteHelp" />
              <p id="adminNoteHelp" className="m-0 mt-1 text-xs text-muted">Required to reject. When you approve, reject or refund, this note is included in the customer&apos;s email.</p>
              <label className="mt-3 flex cursor-pointer items-center gap-2 font-semibold">
                <input type="checkbox" className="h-5 w-5" checked={emailCustomer} onChange={(e) => setEmailCustomer(e.target.checked)} />
                <Mail className="h-4 w-4 text-brand" aria-hidden /> Email the customer ({b.customer_email})
              </label>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-line px-6 py-4">
          {/* Only the changes ADMIN_NEXT_STATUS allows: rejected and refunded bookings are final. */}
          {allowed.length === 0 ? (
            <p className="m-0 mr-auto self-center text-sm text-muted">
              {b.payment_status === "rejected"
                ? "This booking was rejected, so it's closed and can't be approved. If the member still wants to go, they need to book again."
                : "This booking was refunded and is closed."}
            </p>
          ) : null}
          {allowed.includes("refunded") ? (
            <button type="button" className={btn.ghost} disabled={busy !== null} onClick={() => act("refunded")}>
              {busy === "refunded" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />} Mark refunded
              {b.payment_status === "cancelled" && refundDue(b) ? ` · ${formatPkr(refundDue(b)!.amount)}` : ""}
            </button>
          ) : null}
          {allowed.includes("rejected") ? (
            <button type="button" className={btn.danger} disabled={busy !== null} onClick={() => act("rejected")}>
              {busy === "rejected" ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />} Reject payment
            </button>
          ) : null}
          {allowed.includes("approved") ? (
            <button type="button" className={btn.primary} disabled={busy !== null} onClick={() => act("approved")}>
              {busy === "approved" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Approve payment
            </button>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
