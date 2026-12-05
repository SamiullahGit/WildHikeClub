"use client";

import type { Trip } from "@/lib/types";
import { useLocale } from "./LocaleProvider";
import { Price } from "./Price";
import { useOpenTrip } from "./TripModalProvider";
import { WeatherLine } from "./Weather";

export function NextHikeCard({ trip }: { trip: Trip }) {
  const openTrip = useOpenTrip();
  const { t } = useLocale();
  return (
    <aside className="nx" aria-label={t("next.label")}>
      <small>{t("next.label")}</small>
      <b>{trip.title}</b>
      <span className="meta">
        {trip.date_label} · {t("card.spotsLeft", { n: trip.seats_left })}
      </span>
      <WeatherLine trip={trip} />
      <div className="pr">
        <Price pkr={trip.pkr_price} oldPkr={trip.old_pkr_price} />
      </div>
      <button className="btn" type="button" onClick={() => openTrip(trip)}>
        {t("next.book")}
      </button>
    </aside>
  );
}
