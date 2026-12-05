"use client";

import { useEffect, useState } from "react";
import { addDays, todayISO, tripEnd } from "@/lib/dates";
import type { Trip } from "@/lib/types";
import { FORECAST_HORIZON_DAYS, locateTrip, type ForecastDay, type Place } from "@/lib/weather";

export type ForecastState =
  | { status: "none" } // unknown location / no date / already over
  | { status: "far"; place: Place; availableFrom: string }
  | { status: "loading"; place: Place }
  | { status: "error"; place: Place }
  | { status: "ok"; place: Place; days: ForecastDay[] };

// Shared across components so a trip card and its modal reuse one request.
const cache = new Map<string, Promise<ForecastDay[]>>();

function load(url: string): Promise<ForecastDay[]> {
  let p = cache.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => (r.ok ? (r.json() as Promise<{ days: ForecastDay[] }>) : Promise.reject(new Error("weather"))))
      .then((j) => j.days);
    p.catch(() => cache.delete(url)); // allow a retry later
    cache.set(url, p);
  }
  return p;
}

export function useForecast(trip: Trip): ForecastState {
  const [state, setState] = useState<ForecastState>({ status: "none" });

  useEffect(() => {
    const place = locateTrip(trip);
    if (!place || !trip.start_date) return setState({ status: "none" });

    const today = todayISO();
    const lastDay = tripEnd(trip.start_date, trip.days);
    const horizon = addDays(today, FORECAST_HORIZON_DAYS);
    if (lastDay < today) return setState({ status: "none" });
    if (trip.start_date > horizon) {
      return setState({ status: "far", place, availableFrom: addDays(trip.start_date, -FORECAST_HORIZON_DAYS) });
    }

    const start = trip.start_date < today ? today : trip.start_date;
    const end = lastDay > horizon ? horizon : lastDay;
    const url = `/api/weather?lat=${place.lat}&lon=${place.lon}&start=${start}&end=${end}`;

    let cancelled = false;
    setState({ status: "loading", place });
    load(url)
      .then((days) => !cancelled && setState({ status: "ok", place, days }))
      .catch(() => !cancelled && setState({ status: "error", place }));
    return () => {
      cancelled = true;
    };
  }, [trip]);

  return state;
}
