"use client";

import type { Trip } from "@/lib/types";
import { useLocale } from "./LocaleProvider";
import { Price } from "./Price";
import { useOpenTrip } from "./TripModalProvider";
import { WeatherLine } from "./Weather";
import { useContentTranslation } from "./ContentTranslation";

export function NextHikeCard({ trip }: { trip: Trip }) {
  const openTrip = useOpenTrip();
  const { t } = useLocale();
  const { tr } = useContentTranslation();
  return (
    <aside className="nx" aria-label={t("next.label")}>
      <small>{t("next.label")}</small>
      <b>{tr(trip.title)}</b>
      <span className="meta">
        {tr(trip.date_label)} · {t("card.spotsLeft", { n: trip.seats_left })}
      </span>
      <WeatherLine trip={trip} />
      <div className="pr">
        <Price pkr={trip.pkr_price} oldPkr={trip.old_pkr_price} />
      </div>
      <button className="btn" type="button" onClick={() => openTrip(trip, { book: true })}>
        {t("card.reserve")}
      </button>
    </aside>
  );
}
