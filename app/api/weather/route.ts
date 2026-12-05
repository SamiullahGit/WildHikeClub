import { NextResponse, type NextRequest } from "next/server";
import type { ForecastDay } from "@/lib/weather";

/**
 * Proxies Open-Meteo (free, no API key) so forecasts are cached server-side
 * for 30 minutes and every visitor doesn't hit the upstream API.
 *   GET /api/weather?lat=35.38&lon=74.57&start=2026-11-28&end=2026-11-30
 */
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

type OpenMeteoDaily = {
  daily?: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: (number | null)[];
    wind_speed_10m_max: number[];
  };
};

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const lat = Number(p.get("lat"));
  const lon = Number(p.get("lon"));
  const start = p.get("start") ?? "";
  const end = p.get("end") ?? "";

  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
  }
  if (!DATE_RE.test(start) || !DATE_RE.test(end) || end < start) {
    return NextResponse.json({ error: "Invalid dates" }, { status: 400 });
  }

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max` +
    `&timezone=Asia%2FKarachi&start_date=${start}&end_date=${end}`;

  try {
    const res = await fetch(url, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
    const json = (await res.json()) as OpenMeteoDaily;
    const d = json.daily;
    if (!d) throw new Error("No daily data");

    const days: ForecastDay[] = d.time.map((date, i) => ({
      date,
      code: d.weather_code[i] ?? 3,
      tmax: Math.round(d.temperature_2m_max[i]),
      tmin: Math.round(d.temperature_2m_min[i]),
      rain: d.precipitation_probability_max[i] ?? 0,
      wind: Math.round(d.wind_speed_10m_max[i]),
    }));

    return NextResponse.json({ days }, { headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600" } });
  } catch {
    return NextResponse.json({ error: "Forecast unavailable" }, { status: 502 });
  }
}
