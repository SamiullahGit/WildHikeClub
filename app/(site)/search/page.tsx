import type { Metadata } from "next";
import { Suspense } from "react";
import { T } from "@/components/LocaleProvider";
import { TripGridSkeleton } from "@/components/Skeletons";
import { TripBrowser } from "@/components/TripBrowser";
import { getPublishedTrips } from "@/lib/data";

export const revalidate = 60;
export const metadata: Metadata = { title: "Search" };

export default async function SearchPage() {
  const trips = await getPublishedTrips();
  return (
    <section className="sec">
      <h2>
        <T k="search.title" />
      </h2>
      <p>
        <T k="search.desc" />
      </p>
      <Suspense fallback={<TripGridSkeleton count={3} />}>
        <TripBrowser trips={trips} />
      </Suspense>
    </section>
  );
}
