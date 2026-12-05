"use client";

import {
  AlertTriangle, Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Droplets, Leaf, Sun, Wind,
  type LucideIcon,
} from "lucide-react";
import { formatShortDate } from "@/lib/dates";
import { HTML_LANG } from "@/lib/i18n";
import type { Trip } from "@/lib/types";
import { adviceFor, cardWarning, condition, seasonTip, type Condition, type ForecastDay } from "@/lib/weather";
import { useLocale } from "./LocaleProvider";
import { useForecast } from "./useForecast";

const ICONS: Record<Condition, LucideIcon> = {
  clear: Sun, partly: CloudSun, cloudy: Cloud, fog: CloudFog, drizzle: CloudDrizzle,
  rain: CloudRain, showers: CloudRain, snow: CloudSnow, storm: CloudLightning,
};

function useDateLocale() {
  const { lang } = useLocale();
  return HTML_LANG[lang] ?? lang.toLowerCase();
}

/** Full forecast + plain-language advice + season tip, shown in the trip details. */
export function WeatherPanel({ trip }: { trip: Trip }) {
  const { t } = useLocale();
  const locale = useDateLocale();
  const fc = useForecast(trip);
  if (fc.status === "none") return null;

  const tip = trip.start_date ? seasonTip(fc.place.zone, trip.start_date) : null;
  const advice = fc.status === "ok" ? adviceFor(fc.days) : [];

  return (
    <section className="wx" aria-labelledby={`wx-${trip.id}`}>
      <h4 id={`wx-${trip.id}`}>{t("weather.title")}</h4>

      {fc.status === "loading" ? (
        <div className="sk" style={{ height: 58 }} aria-label={t("weather.loading")} />
      ) : fc.status === "error" ? (
        <p className="meta">{t("weather.unavailable")}</p>
      ) : fc.status === "far" ? (
        <p className="meta">{t("weather.tooFar", { date: formatShortDate(fc.availableFrom, locale) })}</p>
      ) : (
        <>
          <ul className="wx-days">
            {fc.days.slice(0, 7).map((d) => (
              <DayRow key={d.date} d={d} locale={locale} />
            ))}
          </ul>
          <div className="wx-advice">
            <strong>{t("advice.title")}</strong>
            <ul>
              {advice.length ? (
                advice.map((k) => (
                  <li key={k}>
                    <AlertTriangle aria-hidden /> {t(k)}
                  </li>
                ))
              ) : (
                <li className="good">
                  <Sun aria-hidden /> {t("advice.good")}
                </li>
              )}
            </ul>
          </div>
        </>
      )}

      {tip ? (
        <p className="wx-season">
          <Leaf aria-hidden />
          <span>
            <strong>{t("season.title")}:</strong> {t(tip)}
          </span>
        </p>
      ) : null}
      {fc.status === "ok" ? <p className="wx-src">{t("weather.source")}</p> : null}
    </section>
  );
}

function DayRow({ d, locale }: { d: ForecastDay; locale: string }) {
  const { t } = useLocale();
  const c = condition(d.code);
  const Icon = ICONS[c];
  return (
    <li>
      <span className="wx-date">{formatShortDate(d.date, locale)}</span>
      <span className="wx-cond">
        <Icon aria-hidden /> {t(`wx.${c}`)}
      </span>
      <span className="wx-temp" dir="ltr">
        {d.tmax}° / {d.tmin}°C
      </span>
      <span className="wx-extra">
        <Droplets aria-hidden /> {t("weather.rain", { n: d.rain })}
      </span>
      <span className="wx-extra">
        <Wind aria-hidden /> {t("weather.wind", { n: d.wind })}
      </span>
    </li>
  );
}

/** Proactive warning chip on a trip card — only shown when it matters. */
export function WeatherBadge({ trip }: { trip: Trip }) {
  const { t } = useLocale();
  const fc = useForecast(trip);
  if (fc.status !== "ok") return null;
  const w = cardWarning(fc.days);
  if (!w) return null;
  return (
    <span className={`wx-badge ${w.tone}`}>
      <AlertTriangle aria-hidden /> {t(w.key)}
    </span>
  );
}

/** One-line summary for the "Next weekend hike" card. */
export function WeatherLine({ trip }: { trip: Trip }) {
  const { t } = useLocale();
  const fc = useForecast(trip);
  if (fc.status !== "ok" || !fc.days.length) return null;
  const d = fc.days[0];
  const c = condition(d.code);
  const Icon = ICONS[c];
  return (
    <span className="wx-line">
      <Icon aria-hidden /> {t(`wx.${c}`)} · <span dir="ltr">{d.tmax}°/{d.tmin}°C</span>
      {d.rain >= 40 ? ` · ${t("weather.rain", { n: d.rain })}` : ""}
    </span>
  );
}
