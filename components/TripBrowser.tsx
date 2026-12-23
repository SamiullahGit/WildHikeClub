"use client";

import { ArrowRight, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { formatMoney } from "@/lib/currency";
import { HTML_LANG, type DictKey } from "@/lib/i18n";
import { parseQuery, removeFromQuery, runSearch, suggestQuery, type SearchFilter } from "@/lib/smart-search";
import { DIFFICULTIES, type Trip } from "@/lib/types";
import { useContentTranslation } from "./ContentTranslation";
import { useLocale } from "./LocaleProvider";
import { TripGrid } from "./TripCard";
import { useOpenTrip } from "./TripModalProvider";
import { QuizButton } from "./TripQuiz";

/** Trips listed on the other page (tours on /hikes, hikes on /tours), searched too so nothing is hidden. */
export type Elsewhere = { trips: Trip[]; href: string; page: DictKey };

function useChipLabel() {
  const { t, lang } = useLocale();
  const locale = HTML_LANG[lang] ?? lang.toLowerCase();
  return (f: SearchFilter): string => {
    switch (f.kind) {
      case "difficulty":
        return t(`diff.${f.value}`);
      case "price":
        return t("search.under", { price: formatMoney(f.max, f.currency) });
      case "type":
        return f.value === "hike" ? t("search.hikesOnly") : t("search.toursOnly");
      case "days":
        if (f.min === 1 && f.max === 1) return t("search.dayTrips");
        if (f.min === 2 && f.max === 60) return t("search.multiDay");
        if (f.min === 5 && f.max === 60) return t("search.weekLong");
        if (f.min === f.max) return t("search.daysExact", { n: f.min });
        return t("search.daysRange", { min: f.min, max: f.max });
      case "when": {
        if (f.label === "namedMonth" && f.month !== undefined) {
          const month = new Intl.DateTimeFormat(locale, { month: "long" }).format(new Date(2026, f.month, 1));
          return t("search.inMonth", { month });
        }
        const keys: Record<string, DictKey> = {
          today: "search.today", tomorrow: "search.tomorrow", weekend: "search.weekend", nextWeekend: "search.nextWeekend",
          week: "search.week", nextWeek: "search.nextWeek", month: "search.month",
        };
        return t(keys[f.label]);
      }
    }
  };
}

/**
 * Smart search + difficulty filter for /hikes, /tours and /search.
 * Free text like "easy hike this weekend under 5000" is interpreted into
 * removable filter chips; typos are corrected and the correction is shown.
 * State is mirrored to ?q=&diff= without a server round-trip. Wrap in <Suspense>.
 */
export function TripBrowser({ trips, elsewhere }: { trips: Trip[]; elsewhere?: Elsewhere }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const { t, currency, rates } = useLocale();
  const { tr } = useContentTranslation();
  const openTrip = useOpenTrip();
  const chipLabel = useChipLabel();
  const initialDiff = params.get("diff") ?? "all";

  const [query, setQuery] = useState(params.get("q") ?? "");
  const [diff, setDiff] = useState(DIFFICULTIES.includes(initialDiff as Trip["difficulty"]) ? initialDiff : "all");

  const parsed = useMemo(() => parseQuery(query, currency), [query, currency]);
  const result = useMemo(() => {
    const toPkr = (amount: number, cur: string) => (cur === "PKR" ? amount : amount / (rates[cur] || 1));
    const r = runSearch(trips, parsed, toPkr);
    return { ...r, trips: diff === "all" ? r.trips : r.trips.filter((x) => x.difficulty === diff) };
  }, [trips, parsed, diff, rates]);

  // The same search on the other page's trips: "hunza" on Hikes finds the Hunza tour (H9).
  const other = useMemo(() => {
    if (!elsewhere || !query.trim()) return null;
    const toPkr = (amount: number, cur: string) => (cur === "PKR" ? amount : amount / (rates[cur] || 1));
    const r = runSearch(elsewhere.trips, parsed, toPkr);
    return { ...r, trips: diff === "all" ? r.trips : r.trips.filter((x) => x.difficulty === diff) };
  }, [elsewhere, query, parsed, diff, rates]);
  // Don't say "No trips mention hunza" when the other page has one.
  const unmatched = result.unmatched.filter((term) => !other || other.unmatched.includes(term));
  // A suggestion that leads to trips with free seats (H5).
  const placeholder = useMemo(() => t("search.smartPlaceholder", { q: suggestQuery(trips, currency) }), [trips, currency, t]);

  useEffect(() => {
    const next = new URLSearchParams();
    if (query) next.set("q", query);
    if (diff !== "all") next.set("diff", diff);
    const qs = next.toString();
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
  }, [query, diff, pathname]);

  const reset = () => {
    setQuery("");
    setDiff("all");
  };

  const list = result.trips;

  return (
    <>
      <div className="tools">
        <input
          type="search"
          placeholder={placeholder}
          aria-label={t("filter.placeholder")}
          aria-describedby="search-understood"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select aria-label={t("filter.all")} value={diff} onChange={(e) => setDiff(e.target.value)}>
          <option value="all">{t("filter.all")}</option>
          {DIFFICULTIES.map((d) => (
            <option key={d} value={d}>
              {t(`diff.${d}`)}
            </option>
          ))}
        </select>
        <QuizButton variant="button" />
      </div>

      {/* What the system understood — transparent and editable */}
      <div id="search-understood" aria-live="polite">
        {parsed.filters.length ? (
          <div className="chips">
            <span className="chips-label">
              {t("search.understood")}
            </span>
            {parsed.filters.map((f) => {
              const label = chipLabel(f);
              return (
                <button
                  key={`${f.kind}-${f.source}`}
                  type="button"
                  className="chip"
                  onClick={() => setQuery(removeFromQuery(query, f.source))}
                  aria-label={t("search.remove", { label })}
                  title={t("search.remove", { label })}
                >
                  {label} <X aria-hidden />
                </button>
              );
            })}
          </div>
        ) : null}
        {result.corrections.map((c) => (
          <p key={c.from} className="search-note">
            {t("search.correction", c)}
          </p>
        ))}
        {unmatched.map((term) => (
          <p key={term} className="search-note warn">
            {t("search.noTerm", { term })}
          </p>
        ))}
      </div>

      {trips.length ? (
        <p className="result-count" role="status" aria-live="polite">
          {t("filter.count", { n: list.length, total: trips.length })}
        </p>
      ) : null}
      {other && other.trips.length && elsewhere ? (
        <div className="search-elsewhere" role="status">
          <p>
            <strong>
              {other.trips.length === 1
                ? t("search.elsewhere1", { page: t(elsewhere.page) })
                : t("search.elsewhereN", { n: other.trips.length, page: t(elsewhere.page) })}
            </strong>{" "}
            {other.trips.slice(0, 3).map((x, i) => (
              <span key={x.id}>
                {i ? ", " : ""}
                <button type="button" className="link-btn text-link" onClick={() => openTrip(x)}>
                  {tr(x.title)}
                </button>
              </span>
            ))}
          </p>
          <Link className="btn g" href={`${elsewhere.href}?q=${encodeURIComponent(query)}${diff !== "all" ? `&diff=${diff}` : ""}`}>
            {t("search.elsewhereGo", { page: t(elsewhere.page) })} <ArrowRight aria-hidden />
          </Link>
        </div>
      ) : null}
      {list.length ? (
        <TripGrid trips={list} level={2} />
      ) : other && other.trips.length ? null : trips.length ? (
        <p className="meta">
          {t("filter.none")}{" "}
          <button className="btn g" type="button" onClick={reset}>
            {t("filter.reset")}
          </button>
        </p>
      ) : (
        <p className="meta">{t("filter.empty")}</p>
      )}
    </>
  );
}
