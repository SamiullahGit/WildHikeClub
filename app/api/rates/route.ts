import { NextResponse } from "next/server";
import { getRates } from "@/lib/rates";

// Cached for an hour; getRates() falls back to static rates when offline.
export const revalidate = 3600;

export async function GET() {
  const payload = await getRates();
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
