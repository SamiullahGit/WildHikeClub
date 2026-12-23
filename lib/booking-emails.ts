import { refundAccount, refundAccountLabel, refundDue } from "@/lib/cancellation";
import { SITE, whatsappLink } from "@/lib/config";
import { formatMoney, formatPkr } from "@/lib/currency";
import type { BookingWithTrip } from "@/lib/types";
import type { Email } from "./email";

/** Statuses that send the customer an email. */
export const EMAIL_STATUSES = ["approved", "rejected", "refunded"] as const;
export type EmailStatus = (typeof EMAIL_STATUSES)[number];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

type Row = [label: string, value: string];

/**
 * Builds the status email. Plain, readable layout: large text, one clear heading,
 * a details table, the reason (if any), a single next step and how to reach us.
 * Every email has a plain-text version too.
 */
export function bookingStatusEmail(b: BookingWithTrip, status: EmailStatus, message: string | null, siteUrl: string): Email {
  const trip = b.trips?.title ?? "your trip";
  const first = b.customer_name.split(/\s+/)[0] || b.customer_name;
  const amount = b.currency_code !== "PKR" ? `${formatPkr(Number(b.amount_pkr))} (${formatMoney(Number(b.amount_paid), b.currency_code)})` : formatPkr(Number(b.amount_pkr));
  const bookingsUrl = `${siteUrl}/account?view=bookings`;
  const wa = whatsappLink(SITE.whatsappNumber, `Hi WILD! About my booking ${b.booking_code}`);

  const rows: Row[] = [
    ["Booking code", b.booking_code],
    ["Trip", trip],
    ["Date", b.trips?.date_label ?? "-"],
    ["Seats", String(b.seats_booked)],
    ["Amount", amount],
  ];

  let subject: string, heading: string, intro: string, reasonLabel: string, next: string, button: string, color: string;
  if (status === "approved") {
    subject = `Booking confirmed: ${trip} (${b.booking_code})`;
    heading = "Your seat is confirmed ✅";
    intro = `Hi ${first}, we've verified your payment. Your place on ${trip} is booked.`;
    reasonLabel = "Note from the team";
    next = "We'll share the meeting point and time on WhatsApp before the trip. You can see this booking any time in My bookings.";
    button = "View my bookings";
    color = "#1F4D3F";
  } else if (status === "rejected") {
    subject = `Action needed: payment not verified for ${b.booking_code}`;
    heading = "We couldn't verify your payment";
    intro = `Hi ${first}, we checked the payment for your booking on ${trip} but couldn't confirm it, so your seat isn't reserved yet.`;
    reasonLabel = "Reason";
    next = "Please check the reason above, then reply to this email or message us on WhatsApp with the correct receipt. We'll review it again as soon as we can.";
    button = "Open my bookings";
    color = "#B42318";
  } else {
    const due = refundDue(b);
    if (due) rows.push(["Refunded", due.pct === 100 ? formatPkr(due.amount) : `${formatPkr(due.amount)} (${due.pct}% under our cancellation policy)`]);
    const acct = refundAccount(b);
    if (acct) rows.push(["Sent to", `${refundAccountLabel(acct)} · ${acct.number} (${acct.name})`]);
    subject = `Refund sent for ${b.booking_code}`;
    heading = "Your refund has been sent";
    intro = `Hi ${first}, we've refunded ${due ? formatPkr(due.amount) : "your booking"}${due ? ` for your booking on ${trip}` : ` on ${trip}`}. Depending on your bank it can take a few working days to arrive.`;
    reasonLabel = "Note from the team";
    next = "If the money hasn't arrived within 7 working days, reply to this email with your booking code.";
    button = "View my bookings";
    color = "#1F4D3F";
  }
  const reason = message?.replace(/^Rejected:\s*/i, "").trim() || null;

  const text = [
    heading.replace(/ ✅$/, ""),
    "",
    intro,
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    ...(reason ? ["", `${reasonLabel}: ${reason}`] : []),
    "",
    next,
    "",
    `${button}: ${bookingsUrl}`,
    `WhatsApp: ${wa}`,
    `Phone: ${SITE.contact.phone}`,
    "",
    "WILD Hike Club · NUST, Islamabad",
  ].join("\n");

  const td = "padding:8px 0;font-size:16px;line-height:1.5;vertical-align:top;";
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#F6F7F5;font-family:Arial,Helvetica,sans-serif;color:#101412;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F7F5;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #DDE2DE;border-radius:16px;">
<tr><td style="padding:22px 28px;border-bottom:4px solid ${color};font-size:20px;font-weight:bold;color:#1F4D3F;">WILD Hike Club</td></tr>
<tr><td style="padding:28px;">
<h1 style="margin:0 0 12px;font-size:24px;line-height:1.3;color:${color};">${esc(heading)}</h1>
<p style="margin:0 0 20px;font-size:17px;line-height:1.6;">${esc(intro)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #DDE2DE;border-bottom:1px solid #DDE2DE;margin:0 0 20px;">
${rows.map(([k, v]) => `<tr><td style="${td}width:38%;color:#5B6560;">${esc(k)}</td><td style="${td}font-weight:bold;">${esc(v)}</td></tr>`).join("\n")}
</table>
${reason ? `<div style="margin:0 0 20px;padding:14px 16px;border-left:4px solid ${color};background:${status === "rejected" ? "#FEF3F2" : "#EEF5F1"};border-radius:8px;font-size:16px;line-height:1.6;"><strong>${esc(reasonLabel)}:</strong><br>${esc(reason).replace(/\n/g, "<br>")}</div>` : ""}
<p style="margin:0 0 24px;font-size:16px;line-height:1.6;">${esc(next)}</p>
<a href="${esc(bookingsUrl)}" style="display:inline-block;background:#1F4D3F;color:#ffffff;text-decoration:none;font-weight:bold;font-size:17px;padding:14px 26px;border-radius:999px;">${esc(button)}</a>
<p style="margin:28px 0 0;font-size:15px;line-height:1.6;color:#5B6560;">Questions? Reply to this email, <a href="${esc(wa)}" style="color:#1F4D3F;">message us on WhatsApp</a> or call ${esc(SITE.contact.phone)}.</p>
</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #DDE2DE;font-size:13px;color:#5B6560;">WILD Hike Club · NUST, Islamabad · You're getting this email because you booked a trip with us.</td></tr>
</table></td></tr></table>
</body></html>`;

  return { to: b.customer_email, subject, html, text, replyTo: SITE.contact.email };
}
