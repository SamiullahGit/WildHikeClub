import type { Trip } from "./types";
import { pakistanToday } from "./cancellation";

/** Has this trip already left? Trips without a fixed date never count as departed. Dates are Pakistan dates. */
export function hasDeparted(start: string | null | undefined, today = pakistanToday()): boolean {
  return !!start && start < today;
}

/** Can someone still book a seat: free seats and not yet departed. */
export function isBookable(trip: Pick<Trip, "seats_left" | "start_date">, today = pakistanToday()): boolean {
  return trip.seats_left > 0 && !hasDeparted(trip.start_date, today);
}
