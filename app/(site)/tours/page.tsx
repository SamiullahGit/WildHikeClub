import type { Metadata } from "next";
import { Suspense } from "react";
import { TripGridSkeleton } from "@/components/Skeletons";
import { TripBrowser } from "@/components/TripBrowser";
import { getPublishedTrips } from "@/lib/data";
import { T } from "@/components/LocaleProvider";

export const revalidate = 60;
export const metadata: Metadata = { title: "Multi-Day Northern Tours" };

export default async function ToursPage() {
  // All trips, so a search here can also point to matching day hikes.
  const all = await getPublishedTrips();
  const trips = all.filter((t) => t.type === "tour");
  return (
    <section className="sec">
      <h1><T k="tours.title" /></h1>
      <p><T k="tours.desc" /></p>
      <Suspense fallback={<TripGridSkeleton count={3} />}>
        <TripBrowser trips={trips} elsewhere={{ trips: all.filter((t) => t.type === "hike"), href: "/hikes", page: "nav.hikes" }} />
      </Suspense>
    </section>
  );
}
