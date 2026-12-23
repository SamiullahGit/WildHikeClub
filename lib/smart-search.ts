/**
 * Intelligent search: turns a free-text query such as
 *   "easy hike this weekend under 5000"
 * into structured filters (difficulty, price, dates, length, type) plus
 * free-text terms, and matches those terms against trips with typo
 * tolerance ("fairy medow" → meadows, "hunz" → hunza).
 *
 * Every interpreted filter keeps the exact words it came from (`source`)
 * so the UI can show it as a removable chip — the user always sees what
 * the system understood and can undo it.
 */
import { addDays, overlaps, todayISO, toISO, tripEnd } from "./dates";
import type { Difficulty, Trip, TripType } from "./types";
import { isBookable } from "@/lib/availability";

export type WhenKind = "today" | "tomorrow" | "weekend" | "nextWeekend" | "week" | "nextWeek" | "month" | "namedMonth";

export type SearchFilter =
  | { kind: "difficulty"; value: Difficulty; source: string }
  | { kind: "price"; max: number; currency: string; source: string }
  | { kind: "type"; value: TripType; source: string }
  | { kind: "days"; min: number; max: number; source: string }
  | { kind: "when"; from: string; to: string; label: WhenKind; month?: number; source: string };

export type ParsedQuery = { filters: SearchFilter[]; terms: string[] };

export type SearchResult = {
  trips: Trip[];
  corrections: { from: string; to: string }[];
  unmatched: string[];
};

const STOPWORDS = new Set(
  (
    "a an the in on at for with to of me my i we us our show find search want looking look need needs trip trips " +
    "and or some any best good nice great place places please something go going visit see available upcoming " +
    "near around from by is are be can that this next which what where when who how than less more cost costs price " +
    "under below rs pkr usd per person people"
  ).split(" "),
);

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_RE = /\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\b/;

const CURRENCY_WORDS: [RegExp, string][] = [
  [/^(rs\.?|pkr|rupees?)$/, "PKR"],
  [/^(\$|usd|dollars?)$/, "USD"],
  [/^(aed|dirhams?)$/, "AED"],
  [/^(€|eur|euros?)$/, "EUR"],
  [/^(£|gbp|pounds?)$/, "GBP"],
  [/^(sar|riyals?)$/, "SAR"],
];

function currencyOf(word: string | undefined, fallback: string): string {
  if (!word) return fallback;
  const hit = CURRENCY_WORDS.find(([re]) => re.test(word.trim()));
  return hit ? hit[1] : fallback;
}

/** Saturday–Sunday of this weekend (today counts if it's already the weekend). */
function weekendRange(today: string, offsetWeeks = 0): [string, string] {
  const dow = new Date(`${today}T00:00:00`).getDay(); // 0 Sun … 6 Sat
  let sat: string;
  if (dow === 6) sat = today;
  else if (dow === 0) sat = addDays(today, -1);
  else sat = addDays(today, 6 - dow);
  sat = addDays(sat, offsetWeeks * 7);
  return [sat < today ? today : sat, addDays(sat, 1)];
}

function monthRange(today: string, monthIdx: number): [string, string] {
  const now = new Date(`${today}T00:00:00`);
  let year = now.getFullYear();
  if (monthIdx < now.getMonth()) year += 1; // "march" in November → next March
  const from = toISO(new Date(year, monthIdx, 1));
  const to = toISO(new Date(year, monthIdx + 1, 0));
  return [from < today ? today : from, to];
}

export function parseQuery(raw: string, defaultCurrency: string, today = todayISO()): ParsedQuery {
  const filters: SearchFilter[] = [];
  let w = ` ${raw.toLowerCase().replace(/[“”"]/g, " ").replace(/\s+/g, " ")} `;

  const take = (re: RegExp, build: (m: RegExpMatchArray) => SearchFilter | null) => {
    const m = w.match(re);
    if (!m) return;
    const f = build(m);
    if (f) {
      filters.push(f);
      w = w.replace(m[0], " ");
    }
  };

  // Price: "under 5000", "below rs 3k", "max $40", "< 2500 pkr"
  take(
    /(?:under|below|less than|cheaper than|max(?:imum)?|up ?to|within|<|budget(?: of)?)\s*(rs\.?|pkr|rupees|usd|\$|aed|eur|€|gbp|£|sar)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?\b\s*(rs\.?|pkr|rupees|usd|dollars|aed|eur|euros|gbp|pounds|sar)?/,
    (m) => {
      let amount = Number(m[2].replace(/,/g, ""));
      if (m[3]) amount *= 1000;
      if (!Number.isFinite(amount) || amount <= 0) return null;
      return { kind: "price", max: amount, currency: currencyOf(m[1] || m[4], defaultCurrency), source: m[0].trim() };
    },
  );
  take(/\b(cheap|cheapest|affordable|low[- ]cost|budget)\b/, (m) => ({ kind: "price", max: 5000, currency: "PKR", source: m[0].trim() }));

  // When — longest phrases first
  const when = (label: WhenKind, range: [string, string], source: string, month?: number): SearchFilter => ({
    kind: "when", label, from: range[0], to: range[1], source, month,
  });
  take(/\bnext weekend\b/, (m) => when("nextWeekend", weekendRange(today, 1), m[0]));
  take(/\b(this )?weekend\b/, (m) => when("weekend", weekendRange(today), m[0].trim()));
  take(/\bnext week\b/, (m) => {
    const dow = new Date(`${today}T00:00:00`).getDay();
    const mon = addDays(today, ((8 - dow) % 7) || 7);
    return when("nextWeek", [mon, addDays(mon, 6)], m[0]);
  });
  take(/\b(this week|next 7 days|coming days|soon)\b/, (m) => when("week", [today, addDays(today, 6)], m[0]));
  take(/\b(this month)\b/, (m) => {
    const now = new Date(`${today}T00:00:00`);
    return when("month", [today, toISO(new Date(now.getFullYear(), now.getMonth() + 1, 0))], m[0]);
  });
  take(/\btoday\b/, (m) => when("today", [today, today], m[0]));
  take(/\btomorrow\b/, (m) => when("tomorrow", [addDays(today, 1), addDays(today, 1)], m[0]));
  take(new RegExp(`(?:in |during )?${MONTH_RE.source}`), (m) => {
    const word = m[m.length - 1] ?? m[1];
    const idx = MONTHS.indexOf(word.slice(0, 3));
    if (idx < 0) return null;
    return when("namedMonth", monthRange(today, idx), m[0].trim(), idx);
  });

  // Length
  take(/\b(\d{1,2})\s*(?:-|to|–)\s*(\d{1,2})\s*days?\b/, (m) => ({
    kind: "days", min: Math.min(+m[1], +m[2]), max: Math.max(+m[1], +m[2]), source: m[0].trim(),
  }));
  take(/\b(day trips?|day hikes?|one[- ]day|single[- ]day|1[- ]day|half[- ]day)\b/, (m) => ({ kind: "days", min: 1, max: 1, source: m[0] }));
  take(/\b(\d{1,2})[- ]?days?\b/, (m) => ({ kind: "days", min: +m[1], max: +m[1], source: m[0].trim() }));
  take(/\b(multi[- ]?day|overnight|long trips?)\b/, (m) => ({ kind: "days", min: 2, max: 60, source: m[0] }));
  take(/\b(a |one )?week(?:[- ]long)?\b/, (m) => ({ kind: "days", min: 5, max: 60, source: m[0].trim() }));

  // Difficulty
  take(/\b(easy|easiest|beginners?|simple|gentle|family|families|kids|children|relaxed|light)\b/, (m) => ({ kind: "difficulty", value: "Easy", source: m[0] }));
  take(/\b(moderate|medium|intermediate)\b/, (m) => ({ kind: "difficulty", value: "Moderate", source: m[0] }));
  take(/\b(hard|hardest|difficult|challenging|tough|advanced|strenuous|extreme)\b/, (m) => ({ kind: "difficulty", value: "Challenging", source: m[0] }));

  // Type
  take(/\b(tours?|expeditions?)\b/, (m) => ({ kind: "type", value: "tour", source: m[0] }));
  take(/\b(hikes?|hiking|walks?|treks?|trekking)\b/, (m) => ({ kind: "type", value: "hike", source: m[0] }));

  const terms = w
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t) && !/^\d+$/.test(t));

  return { filters, terms: Array.from(new Set(terms)) };
}

/** Optimal-string-alignment (Damerau–Levenshtein) distance. */
export function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

function words(trip: Trip): string[] {
  return `${trip.title} ${trip.region} ${trip.summary} ${trip.slug.replace(/-/g, " ")}`
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((x) => x.length >= 2);
}

type TermMatch = "exact" | "fuzzy" | null;

function matchTerm(term: string, vocab: string[]): { kind: TermMatch; word?: string } {
  if (vocab.some((v) => v === term || (term.length >= 3 && v.startsWith(term)))) return { kind: "exact" };
  if (term.length < 4) return { kind: null };
  let best: { word: string; dist: number } | null = null;
  for (const v of vocab) {
    if (Math.abs(v.length - term.length) > 2) continue;
    const limit = Math.max(term.length, v.length) >= 7 ? 2 : 1;
    const dist = editDistance(term, v);
    if (dist <= limit && (!best || dist < best.dist)) best = { word: v, dist };
  }
  return best ? { kind: "fuzzy", word: best.word } : { kind: null };
}

/**
 * Applies parsed filters and fuzzy text terms.
 * `toPkr` converts a price typed in another currency back to PKR.
 */
export function runSearch(trips: Trip[], parsed: ParsedQuery, toPkr: (amount: number, currency: string) => number): SearchResult {
  let list = trips.filter((t) =>
    parsed.filters.every((f) => {
      switch (f.kind) {
        case "difficulty":
          return t.difficulty === f.value;
        case "type":
          return t.type === f.value;
        case "price":
          return t.pkr_price <= toPkr(f.max, f.currency) + 0.5;
        case "days":
          return t.days >= f.min && t.days <= f.max;
        case "when":
          return !!t.start_date && overlaps(t.start_date, tripEnd(t.start_date, t.days), f.from, f.to);
      }
    }),
  );

  const corrections: { from: string; to: string }[] = [];
  const unmatched: string[] = [];
  if (parsed.terms.length) {
    const vocabByTrip = new Map(trips.map((t) => [t.id, words(t)]));
    const allVocab = Array.from(new Set(trips.flatMap((t) => vocabByTrip.get(t.id) ?? [])));

    for (const term of parsed.terms) {
      const global = matchTerm(term, allVocab);
      if (global.kind === "fuzzy" && global.word) corrections.push({ from: term, to: global.word });
      if (global.kind === null) unmatched.push(term);
    }

    // Rank by how many known terms each trip matches; keep the best-matching trips.
    const known = parsed.terms.filter((t) => !unmatched.includes(t));
    if (known.length) {
      const scored = list.map((t) => ({
        t,
        n: known.filter((term) => matchTerm(term, vocabByTrip.get(t.id) ?? []).kind !== null).length,
      }));
      const best = Math.max(0, ...scored.map((s) => s.n));
      list = best > 0 ? scored.filter((s) => s.n === best).map((s) => s.t) : [];
    } else {
      list = [];
    }
  }

  return { trips: list, corrections, unmatched };
}

/** Removes the words a filter came from, so dismissing a chip edits the query. */
export function removeFromQuery(query: string, source: string): string {
  const idx = query.toLowerCase().indexOf(source.toLowerCase());
  if (idx < 0) return query;
  return `${query.slice(0, idx)} ${query.slice(idx + source.length)}`.replace(/\s+/g, " ").trim();
}

/**
 * An example query for the search box that leads to trips with free seats
 * (never to a sold-out one): built from an open trip, e.g. "moderate hike
 * under 5000", and checked by running it. Prices are said in rupees.
 */
export function suggestQuery(trips: Trip[], displayCurrency: string): string {
  const rs = displayCurrency === "PKR" ? "" : "rs ";
  let best = "hike this month";
  let bestScore = 0;
  for (const x of trips.filter((t) => isBookable(t))) {
    const q = `${x.difficulty.toLowerCase()} ${x.type === "hike" ? "hike" : "tour"} under ${rs}${Math.ceil((x.pkr_price + 1) / 1000) * 1000}`;
    const found = runSearch(trips, parseQuery(q, displayCurrency), (amount) => amount).trips;
    const open = found.filter((t) => isBookable(t)).length;
    const score = found.length === open ? open : 0; // every result must be bookable
    if (score > bestScore) {
      best = q;
      bestScore = score;
    }
  }
  return best;
}
