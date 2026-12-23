"use client";

import { CalendarX2 } from "lucide-react";
import type { Trip } from "@/lib/types";
import { useLocale } from "./LocaleProvider";
import { Price } from "./Price";
import { useOpenTrip } from "./TripModalProvider";
import { WeatherBadge } from "./Weather";
import { useContentTranslation } from "./ContentTranslation";
import { hasDeparted } from "@/lib/availability";

// `level` keeps the heading outline correct: h3 under a section h2 (home), h2 directly under the page h1 (lists).
export function TripCard({ trip, level = 3 }: { trip: Trip; level?: 2 | 3 }) {
  const Heading = level === 2 ? "h2" : "h3";
  const openTrip = useOpenTrip();
  const { t } = useLocale();
  const { tr } = useContentTranslation();
  const booked = trip.total_seats - trip.seats_left;
  const pct = trip.total_seats > 0 ? Math.round((booked / trip.total_seats) * 100) : 100;
  const departed = hasDeparted(trip.start_date);
  const soldOut = trip.seats_left <= 0;
  const closed = departed || soldOut;

  return (
    // The whole card opens the trip: big target for novice/elderly users (Fitts's law).
    // Keyboard and screen-reader users still use the real buttons inside, so the card
    // itself is not a focusable "button" (no nested interactive elements).
    <article
      className={`card card-click${departed ? " is-departed" : ""}`}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("button, a")) return; // inner controls handle themselves
        if (window.getSelection()?.toString()) return; // don't hijack text selection
        openTrip(trip);
      }}
    >
      <div className="cv">
        {trip.image_url ? <img src={trip.image_url} alt={tr(trip.title)} loading="lazy" /> : null}
        <span className="tag">
          {t(`diff.${trip.difficulty}`)} · {trip.days === 1 ? t("card.dayHike") : t("card.days", { n: trip.days })}
        </span>
        <button className="info" type="button" onClick={() => openTrip(trip)}>
          {t("card.details")}
        </button>
        <WeatherBadge trip={trip} />
      </div>
      <div className="bd">
        <div className="meta">
          {tr(trip.region)} · {tr(trip.date_label)}
        </div>
        <Heading>{tr(trip.title)}</Heading>
        <p className="meta" style={{ margin: 0 }}>
          {tr(trip.summary)}
        </p>
        {departed ? (
          <p className="departed-note">
            <CalendarX2 width={18} height={18} aria-hidden /> {t("card.departed")}
          </p>
        ) : (
        <div className="availability">
          <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={soldOut ? t("card.soldOut") : t("trip.spotsOf", { n: trip.seats_left, total: trip.total_seats })}>
            <span style={{ width: `${pct}%` }} />
          </div>
          <div className="meta">
            {soldOut ? (
              <strong>{t("card.soldOut")}</strong>
            ) : (
              <>
                <strong>{t("card.spotsLeft", { n: trip.seats_left })}</strong> {t("card.of", { total: trip.total_seats })}
              </>
            )}
          </div>
        </div>
        )}
        <div className="pr">
          <Price pkr={trip.pkr_price} oldPkr={trip.old_pkr_price} />
        </div>
        {/* "Reserve seat" goes straight to the booking step, as its label says; sold-out or departed trips show details instead. */}
        <button className={closed ? "btn g" : "btn"} type="button" onClick={() => openTrip(trip, closed ? undefined : { book: true })}>
          {closed ? t("card.view") : t("card.reserve")}
        </button>
      </div>
    </article>
  );
}

export function TripGrid({ trips, level }: { trips: Trip[]; level?: 2 | 3 }) {
  return (
    <div className="grid trips-grid">
      {trips.map((t) => (
        <TripCard key={t.id} trip={t} level={level} />
      ))}
    </div>
  );
}
