import { FALLBACK_GALLERY, FALLBACK_TRIPS } from "./fallback-data";
import { createPublicSupabase } from "./supabase/server";
import type { GalleryItem, PlaceRatingSummary, Trip, TripType } from "./types";

/** Published trips ordered by departure. Uses sample data when Supabase isn't configured. */
export async function getPublishedTrips(type?: TripType): Promise<Trip[]> {
  const supabase = createPublicSupabase();
  if (!supabase) return type ? FALLBACK_TRIPS.filter((t) => t.type === type) : FALLBACK_TRIPS;

  let query = supabase
    .from("trips")
    .select("*")
    .eq("is_published", true)
    .order("start_date", { ascending: true, nullsFirst: false });
  if (type) query = query.eq("type", type);

  const { data, error } = await query;
  if (error) {
    console.error("[getPublishedTrips]", error.message);
    return [];
  }
  return data ?? [];
}

export async function getGalleryItems(): Promise<GalleryItem[]> {
  const supabase = createPublicSupabase();
  if (!supabase) return FALLBACK_GALLERY;

  const { data, error } = await supabase.from("gallery_items").select("*").order("created_at", { ascending: false });
  if (error) {
    console.error("[getGalleryItems]", error.message);
    return [];
  }
  return data ?? [];
}

/**
 * Average star rating per gallery place, keyed by place slug. Returns an
 * empty object (no ratings shown) if Supabase or the ratings table isn't set up.
 */
export async function getPlaceRatings(): Promise<Record<string, PlaceRatingSummary>> {
  const supabase = createPublicSupabase();
  if (!supabase) return {};
  const { data, error } = await supabase.rpc("place_rating_summary");
  if (error) {
    // Expected until supabase/ratings.sql has been run once.
    if (!/does not exist|Could not find/i.test(error.message)) console.error("[getPlaceRatings]", error.message);
    return {};
  }
  return Object.fromEntries((data ?? []).map((r) => [r.place_slug, { ...r, average: Number(r.average), ratings: Number(r.ratings) }]));
}

/** First upcoming day hike (falls back to the first trip). */
export function pickNextHike(trips: Trip[]): Trip | null {
  const today = new Date().toISOString().slice(0, 10);
  const hikes = trips.filter((t) => t.type === "hike" && t.seats_left > 0);
  return (
    hikes.find((t) => !t.start_date || t.start_date >= today) ??
    hikes[0] ??
    trips[0] ??
    null
  );
}
