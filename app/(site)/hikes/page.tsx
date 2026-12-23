import type { Metadata } from "next";
import { Suspense } from "react";
import { TripGridSkeleton } from "@/components/Skeletons";
import { TripBrowser } from "@/components/TripBrowser";
import { getPublishedTrips } from "@/lib/data";
import { T } from "@/components/LocaleProvider";

export const revalidate = 60;
export const metadata: Metadata = { title: "Weekend Day Hikes" };

export default async function HikesPage() {
  // All trips, so a search here can also point to matching tours (e.g. "hunza").
  const all = await getPublishedTrips();
  const trips = all.filter((t) => t.type === "hike");
  return (
    <section className="sec">
      <h1><T k="hikes.title" /></h1>
      <p><T k="hikes.desc" /></p>
      <Suspense fallback={<TripGridSkeleton count={3} />}>
        <TripBrowser trips={trips} elsewhere={{ trips: all.filter((t) => t.type === "tour"), href: "/tours", page: "nav.tours" }} />
      </Suspense>
    </section>
  );
}
