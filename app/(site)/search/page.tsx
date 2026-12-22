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
      <h1>
        <T k="search.title" />
      </h1>
      <p>
        <T k="search.desc" />
      </p>
      <Suspense fallback={<TripGridSkeleton count={3} />}>
        <TripBrowser trips={trips} />
      </Suspense>
    </section>
  );
}
