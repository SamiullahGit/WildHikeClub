import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

type Body = {
  customer_name?: unknown;
  customer_phone?: unknown;
  destination?: unknown;
  group_size?: unknown;
  notes?: unknown;
};

/** Public custom-trip inquiry. Inserts through RLS (anon may only insert status='new'). */
export async function POST(req: NextRequest) {
  const supabase = createServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: "Requests aren't configured yet — please message us on WhatsApp." }, { status: 503 });
  }

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const name = String(body.customer_name ?? "").trim();
  const phone = String(body.customer_phone ?? "").trim();
  const destination = String(body.destination ?? "").trim().slice(0, 120);
  const groupSize = Number(body.group_size);
  const notes = String(body.notes ?? "").trim().slice(0, 2000) || null;

  if (name.length < 2 || name.length > 120) return NextResponse.json({ error: "Please enter your name." }, { status: 400 });
  if (phone.replace(/\D/g, "").length < 10) return NextResponse.json({ error: "Please enter a valid WhatsApp / phone number." }, { status: 400 });
  if (!destination) return NextResponse.json({ error: "Choose a destination." }, { status: 400 });
  if (!Number.isInteger(groupSize) || groupSize < 1 || groupSize > 500) {
    return NextResponse.json({ error: "Group size must be a whole number." }, { status: 400 });
  }

  const { error } = await supabase.from("custom_trip_requests").insert({
    customer_name: name,
    customer_phone: phone,
    destination,
    group_size: groupSize,
    notes,
  });

  if (error) {
    console.error("[custom-requests]", error.message);
    return NextResponse.json({ error: "Could not send your request. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}
