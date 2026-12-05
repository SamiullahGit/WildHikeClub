/**
 * Intelligent UI — context-aware weather & season advice.
 * Turns a raw forecast into plain-language, actionable advice and decides
 * when a warning is important enough to surface proactively on trip cards.
 */
import type { DictKey } from "./i18n";
import type { Trip } from "./types";

export type Zone = "north" | "hills" | "plains";
export type Place = { lat: number; lon: number; zone: Zone };

/** Known destinations, most specific first (matched against slug/title/region). */
const GAZETTEER: { match: RegExp; place: Place }[] = [
  { match: /fairy meadow|raikot|beyal|nanga parbat/, place: { lat: 35.385, lon: 74.578, zone: "north" } },
  { match: /attabad|gojal/, place: { lat: 36.335, lon: 74.86, zone: "north" } },
  { match: /passu|khunjerab/, place: { lat: 36.48, lon: 74.89, zone: "north" } },
  { match: /hunza|karimabad|altit|baltit/, place: { lat: 36.317, lon: 74.65, zone: "north" } },
  { match: /skardu|shangrila|kachura|shigar|basho/, place: { lat: 35.297, lon: 75.633, zone: "north" } },
  { match: /deosai|sheosar/, place: { lat: 35.0, lon: 75.45, zone: "north" } },
  { match: /naltar/, place: { lat: 36.16, lon: 74.18, zone: "north" } },
  { match: /gilgit/, place: { lat: 35.92, lon: 74.31, zone: "north" } },
  { match: /neelum|neelam|arang kel|ratti gali|sharda|keran/, place: { lat: 34.79, lon: 74.19, zone: "hills" } },
  { match: /naran|kaghan|shogran|saif/, place: { lat: 34.91, lon: 73.65, zone: "hills" } },
  { match: /swat|kalam|malam jabba/, place: { lat: 35.49, lon: 72.58, zone: "hills" } },
  { match: /mushkpuri|dunga gali/, place: { lat: 34.06, lon: 73.468, zone: "hills" } },
  { match: /miranjani/, place: { lat: 34.084, lon: 73.398, zone: "hills" } },
  { match: /nathia|galiyat|murree|ayubia/, place: { lat: 34.073, lon: 73.381, zone: "hills" } },
  { match: /margalla|trail 5|trail-5|pir sohawa|islamabad|rawalpindi/, place: { lat: 33.745, lon: 73.06, zone: "plains" } },
  { match: /lahore/, place: { lat: 31.55, lon: 74.34, zone: "plains" } },
];

export function locateTrip(trip: Pick<Trip, "slug" | "title" | "region">): Place | null {
  const text = `${trip.slug} ${trip.title} ${trip.region}`.toLowerCase();
  return GAZETTEER.find((g) => g.match.test(text))?.place ?? null;
}

export type ForecastDay = { date: string; code: number; tmax: number; tmin: number; rain: number; wind: number };

export type Condition = "clear" | "partly" | "cloudy" | "fog" | "drizzle" | "rain" | "showers" | "snow" | "storm";

/** WMO weather code → condition. */
export function condition(code: number): Condition {
  if (code === 0) return "clear";
  if (code <= 2) return "partly";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if (code >= 61 && code <= 67) return "rain";
  if (code >= 71 && code <= 77) return "snow";
  if (code >= 80 && code <= 82) return "showers";
  if (code === 85 || code === 86) return "snow";
  if (code >= 95) return "storm";
  return "cloudy";
}

export type AdviceKey = "advice.storm" | "advice.freezing" | "advice.rain" | "advice.wind" | "advice.hot";

/** Plain-language advice for the trip's days, most important first. */
export function adviceFor(days: ForecastDay[]): AdviceKey[] {
  const out = new Set<AdviceKey>();
  for (const d of days) {
    const c = condition(d.code);
    if (c === "storm") out.add("advice.storm");
    if (d.tmin <= 0 || c === "snow") out.add("advice.freezing");
    // Precipitation at freezing temps falls as snow — covered by the freezing advice.
    if (c !== "snow" && (d.rain >= 60 || c === "rain" || c === "showers" || c === "drizzle")) out.add("advice.rain");
    if (d.wind >= 40) out.add("advice.wind");
    if (d.tmax >= 32) out.add("advice.hot");
  }
  const order: AdviceKey[] = ["advice.storm", "advice.freezing", "advice.rain", "advice.wind", "advice.hot"];
  return order.filter((k) => out.has(k));
}

/** The single most important warning worth showing on a trip card, if any. */
export function cardWarning(days: ForecastDay[]): { key: DictKey; tone: "danger" | "warn" } | null {
  const a = adviceFor(days);
  if (a.includes("advice.storm")) return { key: "badge.storm", tone: "danger" };
  if (a.includes("advice.rain")) return { key: "badge.rain", tone: "warn" };
  if (a.includes("advice.freezing")) return { key: "badge.freezing", tone: "warn" };
  if (a.includes("advice.wind")) return { key: "badge.wind", tone: "warn" };
  return null;
}

/** Season tip based on the destination's climate zone and departure month. */
export function seasonTip(zone: Zone, startDate: string): DictKey | null {
  const m = Number(startDate.slice(5, 7)); // 1–12
  if (zone === "north") {
    if (m >= 11 || m <= 3) return "season.northWinter";
    if (m >= 6 && m <= 9) return "season.northSummer";
  }
  if (zone === "hills") {
    if (m === 12 || m <= 2) return "season.hillsWinter";
    if (m === 7 || m === 8) return "season.monsoon";
  }
  if (zone === "plains") {
    if (m === 5 || m === 6) return "season.plainsSummer";
    if (m === 7 || m === 8) return "season.monsoon";
  }
  return null;
}

/** Open-Meteo provides daily forecasts ~16 days ahead. */
export const FORECAST_HORIZON_DAYS = 15;
