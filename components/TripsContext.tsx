"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Trip } from "@/lib/types";
import { isBookable } from "@/lib/availability";

/**
 * All published trips, shared with client components that need to look one
 * up (similar trips for a sold-out departure, the trip summary on sign-up).
 */
const TripsContext = createContext<Trip[]>([]);

export function TripsProvider({ trips, children }: { trips: Trip[]; children: ReactNode }) {
  return <TripsContext.Provider value={trips}>{children}</TripsContext.Provider>;
}

export const useAllTrips = () => useContext(TripsContext);

const RANK = { Easy: 0, Moderate: 1, Challenging: 2 } as const;

/** Up to `limit` trips with free seats that are most like `trip`: same kind, similar level, nearest date. */
export function similarOpenTrips(trip: Trip, trips: Trip[], limit = 3): Trip[] {
  const day = (d: string | null) => (d ? Date.parse(d) / 864e5 : Number.POSITIVE_INFINITY);
  return trips
    .filter((x) => x.id !== trip.id && isBookable(x))
    .map((x) => ({
      x,
      cost:
        (x.type === trip.type ? 0 : 100) +
        Math.abs(RANK[x.difficulty] - RANK[trip.difficulty]) * 20 +
        Math.min(60, Math.abs(day(x.start_date) - day(trip.start_date)) || 0),
    }))
    .sort((a, b) => a.cost - b.cost)
    .slice(0, limit)
    .map((s) => s.x);
}
