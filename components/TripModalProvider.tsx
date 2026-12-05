"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import type { PaymentMethod, Trip } from "@/lib/types";
import { TripDetailModal } from "./TripDetailModal";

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
