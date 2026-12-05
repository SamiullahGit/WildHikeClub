import { FALLBACK_RATES, SUPPORTED_CURRENCY_CODES } from "./currency";
import type { RatesPayload } from "./types";

const RATES_URL = "https://open.er-api.com/v6/latest/PKR";

type ErApiResponse = {
  result?: string;
  rates?: Record<string, number>;
  time_last_update_utc?: string;
};

/**
 * Live PKR-based exchange rates, cached by Next for an hour.
 * Falls back to the static table so offline dev and API outages still work.
 */
export async function getRates(): Promise<RatesPayload> {
  try {
    const res = await fetch(RATES_URL, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw new Error(`Rates API responded ${res.status}`);
    const json = (await res.json()) as ErApiResponse;
    if (json.result !== "success" || !json.rates) throw new Error("Rates API returned no data");

    const rates: Record<string, number> = { ...FALLBACK_RATES };
    for (const code of SUPPORTED_CURRENCY_CODES) {
      const r = json.rates[code];
      if (typeof r === "number" && Number.isFinite(r) && r > 0) rates[code] = r;
    }
    rates.PKR = 1;

    return {
      base: "PKR",
      rates,
      source: "live",
      updatedAt: json.time_last_update_utc
        ? new Date(json.time_last_update_utc).toISOString()
        : new Date().toISOString(),
    };
  } catch {
    return { base: "PKR", rates: { ...FALLBACK_RATES }, source: "fallback", updatedAt: new Date().toISOString() };
  }
}
