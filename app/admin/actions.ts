"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { EMAIL_STATUSES, bookingStatusEmail, type EmailStatus } from "@/lib/booking-emails";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { createServerSupabase, getAdminProfile } from "@/lib/supabase/server";
import type { BookingWithTrip } from "@/lib/types";

/** Purge cached public pages after an admin edits trips, seats or gallery. */
export async function revalidatePublicSite(): Promise<void> {
  const admin = await getAdminProfile();
  if (!admin) throw new Error("Unauthorized");
  revalidatePath("/", "layout");
}

export type NotifyResult = { sent: true; to: string } | { sent: false; error: string };

/**
 * Emails the customer about their booking's current status (approved, rejected or refunded).
 * The status, address and trip are read from the database, never taken from the browser;
 * `message` is the admin's note (for a rejection, the reason saved with the booking is used).
 */
export async function notifyBookingStatus(bookingId: string, message?: string | null): Promise<NotifyResult> {
  const admin = await getAdminProfile();
  if (!admin) return { sent: false, error: "Only admins can send booking emails." };
  if (!isEmailConfigured()) return { sent: false, error: "Email isn't set up yet (SMTP settings missing)." };

  const supabase = createServerSupabase();
  if (!supabase) return { sent: false, error: "Database isn't configured." };
  const { data, error } = await supabase
    .from("bookings")
    .select("*, trips(id, title, date_label, start_date, slug, type)")
    .eq("id", bookingId)
    .maybeSingle();
  if (error || !data) return { sent: false, error: "Booking not found." };
  const b = data as unknown as BookingWithTrip;

  if (!(EMAIL_STATUSES as readonly string[]).includes(b.payment_status)) {
    return { sent: false, error: "No email is sent for this status." };
  }
  const status = b.payment_status as EmailStatus;
  const note = status === "rejected" ? b.admin_notes : message?.trim() || null;

  const h = headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || `${proto}://${host}`;

  try {
    await sendEmail(bookingStatusEmail(b, status, note, siteUrl));
    return { sent: true, to: b.customer_email };
  } catch (e) {
    console.error("Booking email failed", b.booking_code, e);
    return { sent: false, error: "The email server refused the message. Check the SMTP settings." };
  }
}
