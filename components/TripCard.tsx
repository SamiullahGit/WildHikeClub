"use client";

import type { Trip } from "@/lib/types";
import { useLocale } from "./LocaleProvider";
import { Price } from "./Price";
import { useOpenTrip } from "./TripModalProvider";
import { WeatherBadge } from "./Weather";
import { useContentTranslation } from "./ContentTranslation";

export function TripCard({ trip }: { trip: Trip }) {
  const openTrip = useOpenTrip();
  const { t } = useLocale();
  const { tr } = useContentTranslation();
  const booked = trip.total_seats - trip.seats_left;
  const pct = trip.total_seats > 0 ? Math.round((booked / trip.total_seats) * 100) : 100;
  const soldOut = trip.seats_left <= 0;

  return (
    // The whole card opens the trip: big target for novice/elderly users (Fitts's law).
    // Keyboard and screen-reader users still use the real buttons inside, so the card
    // itself is not a focusable "button" (no nested interactive elements).
    <article
      className="card card-click"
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
        <h3>{tr(trip.title)}</h3>
        <p className="meta" style={{ margin: 0 }}>
          {tr(trip.summary)}
        </p>
        <div className="availability">
          <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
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
        <div className="pr">
          <Price pkr={trip.pkr_price} oldPkr={trip.old_pkr_price} />
        </div>
        <button className="btn" type="button" onClick={() => openTrip(trip)}>
          {soldOut ? t("card.view") : t("card.reserve")}
        </button>
      </div>
    </article>
  );
}

export function TripGrid({ trips }: { trips: Trip[] }) {
  return (
    <div className="grid trips-grid">
      {trips.map((t) => (
        <TripCard key={t.id} trip={t} />
      ))}
    </div>
  );
}
