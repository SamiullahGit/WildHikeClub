import type { Metadata } from "next";
import { Suspense } from "react";
import { TripGridSkeleton } from "@/components/Skeletons";
import { TripBrowser } from "@/components/TripBrowser";
import { getPublishedTrips } from "@/lib/data";
import { T } from "@/components/LocaleProvider";

export const revalidate = 60;
export const metadata: Metadata = { title: "Multi-Day Northern Tours" };

export default async function ToursPage() {
  const trips = await getPublishedTrips("tour");
  return (
    <section className="sec">
      <h2><T k="tours.title" /></h2>
      <p><T k="tours.desc" /></p>
      <Suspense fallback={<TripGridSkeleton count={3} />}>
        <TripBrowser trips={trips} />
      </Suspense>
    </section>
  );
}
