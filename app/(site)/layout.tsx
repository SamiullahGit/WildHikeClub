import type { ReactNode } from "react";
import { AccessibilityPanelProvider } from "@/components/AccessibilityPanel";
import { Footer } from "@/components/Footer";
import { T } from "@/components/LocaleProvider";
import { Navbar } from "@/components/Navbar";
import { TripModalProvider } from "@/components/TripModalProvider";
import { TripQuizProvider } from "@/components/TripQuiz";
import { TripsProvider } from "@/components/TripsContext";
import { VoiceAssistant } from "@/components/VoiceAssistant";
import { getPublishedTrips } from "@/lib/data";

export default async function SiteLayout({ children }: { children: ReactNode }) {
  // The recommender quiz can be opened from any page, so it gets all trips.
  const trips = await getPublishedTrips();
  return (
    <AccessibilityPanelProvider>
      <TripsProvider trips={trips}>
      <TripModalProvider>
        <TripQuizProvider trips={trips}>
          <a className="skip-link" href="#app">
            <T k="common.skip" />
          </a>
          <Navbar />
          <main className="site-main" id="app" tabIndex={-1}>
            {children}
          </main>
          <Footer />
          <VoiceAssistant trips={trips} />
        </TripQuizProvider>
      </TripModalProvider>
      </TripsProvider>
    </AccessibilityPanelProvider>
  );
}
