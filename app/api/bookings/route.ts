import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { MAX_PROOF_BYTES, PROOF_MIME_TYPES } from "@/lib/config";
import { SUPPORTED_CURRENCY_CODES, convertFromPkr } from "@/lib/currency";
import { getRates } from "@/lib/rates";
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server";
import type { BookingInsert, PaymentMethod } from "@/lib/types";
import { hasDeparted } from "@/lib/availability";

export const runtime = "nodejs";

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "application/pdf": "pdf",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

/**
 * Creates a pending booking. Runs server-side with the service role so the
 * price is computed from the database (never trusted from the client) and
 * the receipt upload + insert happen together.
 */
export async function POST(req: NextRequest) {
  const admin = createServiceSupabase();
  if (!admin) return bad("Online booking isn't configured yet. Please contact us on WhatsApp.", 503);

  // Reserving a seat needs a member account; the booking is attached to it.
  const session = createServerSupabase();
  const userId = session ? (await session.auth.getUser()).data.user?.id ?? null : null;
  if (!userId) return bad("Please sign in or create a free account to reserve a seat.", 401);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return bad("Invalid form submission.");
  }

  const str = (k: string) => String(form.get(k) ?? "").trim();
  const tripId = str("trip_id");
  const name = str("customer_name");
  const email = str("customer_email").toLowerCase();
  const phone = str("customer_phone");
  const seats = Number.parseInt(str("seats_booked"), 10);
  const currency = SUPPORTED_CURRENCY_CODES.includes(str("currency_code")) ? str("currency_code") : "PKR";
  const method = str("payment_method") as PaymentMethod;
  const txRef = str("transaction_ref").slice(0, 80) || null;
  const proof = form.get("proof");

  if (!tripId) return bad("Missing trip.");
  if (name.length < 2 || name.length > 120) return bad("Please enter your full name.");
  if (!EMAIL_RE.test(email)) return bad("Please enter a valid email address.");
  if (phone.replace(/\D/g, "").length < 10) return bad("Please enter a valid WhatsApp / phone number.");
  if (!Number.isInteger(seats) || seats < 1 || seats > 10) return bad("Seats must be between 1 and 10.");
  if (method !== "raast_bank" && method !== "card_intl") return bad("Choose a payment method.");

  const file = proof instanceof File && proof.size > 0 ? proof : null;
  if (file) {
    if (!PROOF_MIME_TYPES.includes(file.type)) return bad("Receipt must be a JPG, PNG, WEBP, HEIC image or PDF.");
    if (file.size > MAX_PROOF_BYTES) return bad("Receipt must be smaller than 5 MB.");
  }
  if (method === "raast_bank" && !file && !txRef) {
    return bad("Upload your transfer receipt or enter the transaction reference.");
  }

  const { data: trip, error: tripErr } = await admin
    .from("trips")
    .select("id, slug, pkr_price, seats_left, is_published, start_date")
    .eq("id", tripId)
    .maybeSingle();
  if (tripErr || !trip || !trip.is_published) return bad("This trip is no longer available.", 404);
  if (hasDeparted(trip.start_date)) return bad("This trip has already departed, so it can no longer be booked.", 409);
  if (trip.seats_left < seats) {
    return bad(trip.seats_left === 0 ? "Sorry, this departure just sold out." : `Only ${trip.seats_left} seat(s) left.`, 409);
  }


  const amountPkr = trip.pkr_price * seats;
  const { rates } = await getRates();
  const amountInCurrency = Math.round(convertFromPkr(amountPkr, currency, rates) * 100) / 100;

  let proofPath: string | null = null;
  if (file) {
    proofPath = `${trip.slug}/${new Date().toISOString().slice(0, 10)}-${randomUUID()}.${EXT[file.type] ?? "bin"}`;
    const { error: upErr } = await admin.storage
      .from("payment-proofs")
      .upload(proofPath, file, { contentType: file.type, upsert: false });
    if (upErr) {
      console.error("[bookings] upload failed", upErr.message);
      return bad("Could not upload your receipt. Please try again.", 500);
    }
  }

  const insert: BookingInsert = {
    trip_id: trip.id,
    user_id: userId,
    customer_name: name,
    customer_email: email,
    customer_phone: phone,
    seats_booked: seats,
    currency_code: currency,
    amount_paid: amountInCurrency,
    amount_pkr: amountPkr,
    payment_method: method,
    payment_proof_url: proofPath,
    transaction_ref: txRef,
    payment_status: "pending_verification",
  };

  const { data: booking, error } = await admin.from("bookings").insert(insert).select("booking_code").single();
  if (error || !booking) {
    console.error("[bookings] insert failed", error?.message);
    if (proofPath) await admin.storage.from("payment-proofs").remove([proofPath]);
    return bad("Could not save your booking. Please try again.", 500);
  }

  return NextResponse.json({ bookingCode: booking.booking_code, amountPaid: amountInCurrency, currency }, { status: 201 });
}
