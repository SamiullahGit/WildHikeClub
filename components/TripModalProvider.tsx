"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { FALLBACK_TRIPS } from "@/lib/fallback-data";
import { getBrowserClient } from "@/lib/supabase/client";
import type { PaymentMethod, Trip } from "@/lib/types";
import { TripDetailModal } from "./TripDetailModal";
import { useSessionUser } from "./useSessionUser";
import { isBookable } from "@/lib/availability";

/** Optional: open straight on the booking form, pre-filled (used by the voice assistant). */
export type OpenTripOptions = {
  book?: boolean;
  prefill?: {
    name?: string;
    email?: string;
    phone?: string;
    seats?: number;
    method?: PaymentMethod;
    txRef?: string;
  };
};

type OpenTrip = (trip: Trip, options?: OpenTripOptions) => void;

const TripModalContext = createContext<OpenTrip | null>(null);

export function TripModalProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ trip: Trip; options?: OpenTripOptions; nonce: number } | null>(null);
  const openTrip = useCallback<OpenTrip>((trip, options) => setState({ trip, options, nonce: Date.now() }), []);

  return (
    <TripModalContext.Provider value={openTrip}>
      {children}
      <Suspense fallback={null}>
        <ReserveFromLink openTrip={openTrip} />
      </Suspense>
      <TripDetailModal
        trip={state?.trip ?? null}
        options={state?.options}
        instanceKey={state ? `${state.trip.id}-${state.nonce}` : ""}
        onClose={() => setState(null)}
      />
    </TripModalContext.Provider>
  );
}

export function useOpenTrip() {
  const ctx = useContext(TripModalContext);
  if (!ctx) throw new Error("useOpenTrip must be used inside <TripModalProvider>");
  return ctx;
}

/**
 * After signing up / logging in to reserve a seat, visitors come back with
 * ?reserve=<trip-slug>: reopen that trip on its booking form, then tidy the URL.
 */
function ReserveFromLink({ openTrip }: { openTrip: OpenTrip }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading } = useSessionUser();
  const slug = params.get("reserve");

  useEffect(() => {
    if (!slug || loading) return;
    let cancelled = false;
    (async () => {
      const supabase = getBrowserClient();
      const trip = supabase
        ? (await supabase.from("trips").select("*").eq("slug", slug).eq("is_published", true).maybeSingle()).data
        : FALLBACK_TRIPS.find((t) => t.slug === slug) ?? null;
      if (cancelled) return;
      const rest = new URLSearchParams(params.toString());
      rest.delete("reserve");
      const query = rest.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
      // Signed in -> straight to the booking form; otherwise just show the trip.
      if (trip) openTrip(trip, { book: Boolean(user) && isBookable(trip) });
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, loading, user, params, pathname, router, openTrip]);

  return null;
}
