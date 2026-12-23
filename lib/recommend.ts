/**
 * Intelligent UI — explainable trip recommender.
 *
 * A transparent, rule-based user model: each answer contributes a weighted
 * score (fitness 30, length 25, budget 20, scenery 15, timing 10 = 100) and
 * every contribution produces a human-readable reason, so users can see
 * *why* a trip was recommended (or where it falls short).
 */
import { addDays, daysBetween, todayISO } from "./dates";
import type { Difficulty, Trip } from "./types";
import { isBookable } from "@/lib/availability";

export type Answers = {
  fitness: "beginner" | "some" | "experienced" | null;
  duration: "day" | "short" | "long" | null;
  budget: "low" | "mid" | "any" | null;
  scenery: "lakes" | "peaks" | "forest" | null;
  when: "soon" | "month" | "any" | null;
};

export const BUDGET_PKR = { low: 5000, mid: 25000 } as const;

export type Reason =
  | { ok: boolean; key: "reason.fitnessOk" | "reason.fitnessEasier" | "reason.fitnessUp" | "reason.fitnessHard"; difficulty: Difficulty }
  | { ok: boolean; key: "reason.durationOk" | "reason.durationOff"; days: number }
  | { ok: boolean; key: "reason.budgetOk" | "reason.budgetOver"; pkr: number }
  | { ok: boolean; key: "reason.sceneryOk" | "reason.sceneryOff" }
  | { ok: boolean; key: "reason.dateOk" | "reason.dateOff"; dateLabel: string }
  | { ok: boolean; key: "reason.fewSeats"; n: number; info: true };

/** tooHard: two difficulty levels above the user's fitness (Challenging for a beginner). Never recommended. */
export type Recommendation = { trip: Trip; score: number; reasons: Reason[]; tooHard: boolean };

const RANK: Record<Difficulty, number> = { Easy: 0, Moderate: 1, Challenging: 2 };
const LEVEL = { beginner: 0, some: 1, experienced: 2 } as const;

const SCENERY: Record<NonNullable<Answers["scenery"]>, RegExp> = {
  lakes: /lake|river|stream|attabad|kachura|shangrila|sheosar|waterfall|confluence|rawal/i,
  peaks: /peak|summit|glacier|nanga|parbat|k2|cones|pass|snow|top|ridge|khunjerab|miranjani/i,
  forest: /forest|pine|cedar|oak|meadow|canopy|poplar|valley/i,
};

export function recommend(trips: Trip[], a: Answers, today = todayISO()): Recommendation[] {
  return trips
    .filter((t) => isBookable(t))
    .map((trip) => {
      let score = 0;
      const reasons: Reason[] = [];
      const tooHard = a.fitness !== null && RANK[trip.difficulty] - LEVEL[a.fitness] >= 2;

      // Fitness (30)
      if (a.fitness) {
        const diff = RANK[trip.difficulty] - LEVEL[a.fitness];
        if (diff === 0) {
          score += 30;
          reasons.push({ ok: true, key: "reason.fitnessOk", difficulty: trip.difficulty });
        } else if (diff < 0) {
          score += 22;
          reasons.push({ ok: true, key: "reason.fitnessEasier", difficulty: trip.difficulty });
        } else if (diff === 1) {
          score += 10;
          reasons.push({ ok: false, key: "reason.fitnessUp", difficulty: trip.difficulty });
        } else {
          reasons.push({ ok: false, key: "reason.fitnessHard", difficulty: trip.difficulty });
        }
      } else score += 30;

      // Length (25)
      if (a.duration) {
        const d = trip.days;
        const fit =
          a.duration === "day" ? (d === 1 ? 25 : d <= 4 ? 8 : 0)
          : a.duration === "short" ? (d >= 2 && d <= 4 ? 25 : d === 1 || d <= 6 ? 12 : 5)
          : d >= 5 ? 25 : d >= 3 ? 12 : 3;
        score += fit;
        reasons.push({ ok: fit === 25, key: fit === 25 ? "reason.durationOk" : "reason.durationOff", days: d });
      } else score += 25;

      // Budget (20)
      if (a.budget && a.budget !== "any") {
        const max = BUDGET_PKR[a.budget];
        if (trip.pkr_price <= max) {
          score += 20;
          reasons.push({ ok: true, key: "reason.budgetOk", pkr: trip.pkr_price });
        } else {
          score += trip.pkr_price <= max * 1.25 ? 10 : 0;
          reasons.push({ ok: false, key: "reason.budgetOver", pkr: trip.pkr_price });
        }
      } else score += 20;

      // Scenery (15)
      if (a.scenery) {
        const hit = SCENERY[a.scenery].test(`${trip.title} ${trip.summary} ${trip.itinerary.join(" ")}`);
        score += hit ? 15 : 3;
        reasons.push({ ok: hit, key: hit ? "reason.sceneryOk" : "reason.sceneryOff" });
      } else score += 15;

      // Timing (10)
      if (a.when && a.when !== "any" && trip.start_date) {
        const until = daysBetween(today, trip.start_date);
        const limit = a.when === "soon" ? 14 : 31;
        const inWindow = until >= 0 && trip.start_date <= addDays(today, limit);
        score += inWindow ? 10 : until <= 31 ? 5 : 0;
        reasons.push({ ok: inWindow, key: inWindow ? "reason.dateOk" : "reason.dateOff", dateLabel: trip.date_label });
      } else score += 10;

      if (trip.seats_left <= 3) reasons.push({ ok: true, key: "reason.fewSeats", n: trip.seats_left, info: true });

      // Show strengths first, then trade-offs.
      reasons.sort((x, y) => Number(y.ok) - Number(x.ok));
      return { trip, score: Math.round(score), reasons, tooHard };
    })
    .sort((x, y) => y.score - x.score || (x.trip.start_date ?? "").localeCompare(y.trip.start_date ?? ""));
}

/**
 * Top matches worth showing (≥ 45% fit), at most `limit`. Trips two levels
 * above the user's fitness are never among them (error prevention: a
 * beginner is not offered a Challenging summit).
 */
export function topMatches(recs: Recommendation[], limit = 3): Recommendation[] {
  return recs.filter((r) => !r.tooHard && r.score >= 45).slice(0, limit);
}

/** Trips that would fit apart from being far too hard: shown separately, folded away, with a warning. */
export function tooHardMatches(recs: Recommendation[], limit = 2): Recommendation[] {
  return recs.filter((r) => r.tooHard && r.score >= 45).slice(0, limit);
}
