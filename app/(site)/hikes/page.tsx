import type { Metadata } from "next";
import { Suspense } from "react";
import { TripGridSkeleton } from "@/components/Skeletons";
import { TripBrowser } from "@/components/TripBrowser";
import { getPublishedTrips } from "@/lib/data";
import { T } from "@/components/LocaleProvider";

export const revalidate = 60;
export const metadata: Metadata = { title: "Weekend Day Hikes" };

export default async function HikesPage() {
  const trips = await getPublishedTrips("hike");
  return (
    <section className="sec">
      <h2><T k="hikes.title" /></h2>
      <p><T k="hikes.desc" /></p>
      <Suspense fallback={<TripGridSkeleton count={3} />}>
        <TripBrowser trips={trips} />
      </Suspense>
    </section>
  );
}
