"use client";

import { ArrowLeft, Check, ListChecks, TriangleAlert, Users, X } from "lucide-react";
import Link from "next/link";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { DictKey } from "@/lib/i18n";
import { BUDGET_PKR, recommend, topMatches, type Answers, type Reason, type Recommendation } from "@/lib/recommend";
import type { Trip } from "@/lib/types";
import { Dialog } from "./Dialog";
import { useLocale } from "./LocaleProvider";
import { Price } from "./Price";
import { useOpenTrip } from "./TripModalProvider";
import { useContentTranslation } from "./ContentTranslation";

const OpenQuizContext = createContext<() => void>(() => undefined);
export const useOpenQuiz = () => useContext(OpenQuizContext);

/** Provides the "Find my perfect hike" quiz to the whole public site. */
export function TripQuizProvider({ trips, children }: { trips: Trip[]; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <OpenQuizContext.Provider value={() => setOpen(true)}>
      {children}
      <Dialog open={open} onClose={() => setOpen(false)} className="dg quiz" labelledBy="quizTitle">
        <QuizBody trips={trips} onClose={() => setOpen(false)} />
      </Dialog>
    </OpenQuizContext.Provider>
  );
}

/** Button that opens the quiz (used in the hero and on listing pages). */
export function QuizButton({ variant = "link" }: { variant?: "link" | "button" }) {
  const open = useOpenQuiz();
  const { t } = useLocale();
  if (variant === "button") {
    return (
      <button type="button" className="btn g quiz-btn" onClick={open}>
        <ListChecks width={18} height={18} aria-hidden /> {t("quiz.helpMe")}
      </button>
    );
  }
  return (
    <button type="button" className="hero-link" onClick={open}>
      {t("quiz.open")}
    </button>
  );
}

type QKey = keyof Answers;
type Opt = { value: string; label: DictKey; sub?: DictKey; amountPkr?: number };

const QUESTIONS: { key: QKey; title: DictKey; options: Opt[] }[] = [
  {
    key: "fitness",
    title: "quiz.q.fitness",
    options: [
      { value: "beginner", label: "quiz.fitness.beginner", sub: "quiz.fitness.beginnerSub" },
      { value: "some", label: "quiz.fitness.some", sub: "quiz.fitness.someSub" },
      { value: "experienced", label: "quiz.fitness.experienced", sub: "quiz.fitness.experiencedSub" },
    ],
  },
  {
    key: "duration",
    title: "quiz.q.duration",
    options: [
      { value: "day", label: "quiz.duration.day", sub: "quiz.duration.daySub" },
      { value: "short", label: "quiz.duration.short", sub: "quiz.duration.shortSub" },
      { value: "long", label: "quiz.duration.long", sub: "quiz.duration.longSub" },
    ],
  },
  {
    key: "budget",
    title: "quiz.q.budget",
    options: [
      { value: "low", label: "quiz.budget.upTo", amountPkr: BUDGET_PKR.low },
      { value: "mid", label: "quiz.budget.upTo", amountPkr: BUDGET_PKR.mid },
      { value: "any", label: "quiz.budget.any" },
    ],
  },
  {
    key: "scenery",
    title: "quiz.q.scenery",
    options: [
      { value: "lakes", label: "quiz.scenery.lakes" },
      { value: "peaks", label: "quiz.scenery.peaks" },
      { value: "forest", label: "quiz.scenery.forest" },
    ],
  },
  {
    key: "when",
    title: "quiz.q.when",
    options: [
      { value: "soon", label: "quiz.when.soon" },
      { value: "month", label: "quiz.when.month" },
      { value: "any", label: "quiz.when.any" },
    ],
  },
];

const EMPTY: Answers = { fitness: null, duration: null, budget: null, scenery: null, when: null };

function QuizBody({ trips, onClose }: { trips: Trip[]; onClose: () => void }) {
  const { t, price } = useLocale();
  const openTrip = useOpenTrip();
  const [step, setStep] = useState(0); // 0..4 questions, 5 = results
  const [answers, setAnswers] = useState<Answers>(EMPTY);

  const results = useMemo(() => (step === QUESTIONS.length ? topMatches(recommend(trips, answers)) : []), [step, trips, answers]);

  const answer = (key: QKey, value: string | null) => {
    setAnswers((a) => ({ ...a, [key]: value }) as Answers);
    setStep((s) => s + 1);
  };

  const restart = () => {
    setAnswers(EMPTY);
    setStep(0);
  };

  const close = (
    <button type="button" className="dg-close" onClick={onClose} aria-label={t("common.close")}>
      <X width={20} height={20} aria-hidden />
    </button>
  );

  if (step < QUESTIONS.length) {
    const q = QUESTIONS[step];
    const current = answers[q.key];
    return (
      <div className="dl quiz-body" style={{ paddingTop: 26 }}>
        {close}
        <p className="quiz-kicker">
          {t("quiz.title")}
        </p>
        {step === 0 ? <p className="meta" style={{ marginTop: 4 }}>{t("quiz.intro")}</p> : null}
        <div className="steps">
          <div className="steps-bar" aria-hidden="true">
            {QUESTIONS.map((_, i) => (
              <span key={i} className={i <= step ? "on" : undefined} />
            ))}
          </div>
          <p>{t("quiz.progress", { n: step + 1, total: QUESTIONS.length })}</p>
        </div>
        <h3 id="quizTitle">{t(q.title)}</h3>
        <div className="quiz-opts" role="radiogroup" aria-labelledby="quizTitle">
          {q.options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={current === o.value}
              className={`quiz-opt${current === o.value ? " on" : ""}`}
              onClick={() => answer(q.key, o.value)}
            >
              <strong>{o.amountPkr ? t(o.label, { amount: price(o.amountPkr) }) : t(o.label)}</strong>
              {o.sub ? <small>{t(o.sub)}</small> : null}
            </button>
          ))}
          <button type="button" role="radio" aria-checked={false} className="quiz-opt quiz-skip" onClick={() => answer(q.key, null)}>
            {t("quiz.noPref")}
          </button>
        </div>
        {step > 0 ? (
          <div className="acts">
            <button type="button" className="btn g" onClick={() => setStep(step - 1)}>
              <ArrowLeft width={16} height={16} aria-hidden /> {t("quiz.back")}
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="dl quiz-body" style={{ paddingTop: 26 }}>
      {close}
      <p className="quiz-kicker">
        {t("quiz.title")}
      </p>
      <h3 id="quizTitle">{t("quiz.resultsTitle")}</h3>
      <p className="meta">{t("quiz.resultsIntro")}</p>

      {results.length === 0 ? (
        <div className="note">
          {t("quiz.none")}{" "}
          <Link className="text-link" href="/custom" onClick={onClose}>
            {t("footer.customTrip")} →
          </Link>
        </div>
      ) : (
        <ol className="quiz-results">
          {results.map((r) => (
            <ResultCard
              key={r.trip.id}
              rec={r}
              onView={() => {
                onClose();
                openTrip(r.trip);
              }}
            />
          ))}
        </ol>
      )}

      <div className="acts">
        <button type="button" className="btn g" onClick={restart}>
          {t("quiz.restart")}
        </button>
        <button type="button" className="btn" onClick={onClose}>
          {t("done.done")}
        </button>
      </div>
    </div>
  );
}

function ResultCard({ rec, onView }: { rec: Recommendation; onView: () => void }) {
  const { t } = useLocale();
  const { tr } = useContentTranslation();
  const { trip, score, reasons } = rec;
  return (
    <li className="quiz-result">
      <div className="qr-head">
        {trip.image_url ? <img src={trip.image_url} alt="" /> : null}
        <div>
          <strong>{tr(trip.title)}</strong>
          <span className="meta">
            {tr(trip.region)} · {tr(trip.date_label)}
          </span>
          <div className="qr-match">
            <div className="bar" aria-hidden="true">
              <span style={{ width: `${score}%`, background: "var(--brand)" }} />
            </div>
            <b>{t("quiz.match", { n: score })}</b>
          </div>
        </div>
      </div>
      <ul className="qr-reasons">
        {reasons.map((r, i) => (
          <li key={i} className={"info" in r ? "info" : r.ok ? "ok" : "warn"}>
            {"info" in r ? <Users aria-hidden /> : r.ok ? <Check aria-hidden /> : <TriangleAlert aria-hidden />}
            <ReasonText r={r} />
          </li>
        ))}
      </ul>
      <div className="qr-foot">
        <span className="pr">
          <Price pkr={trip.pkr_price} oldPkr={trip.old_pkr_price} />
        </span>
        <button type="button" className="btn" onClick={onView}>
          {t("quiz.view")}
        </button>
      </div>
    </li>
  );
}

function ReasonText({ r }: { r: Reason }) {
  const { t, price } = useLocale();
  const { tr } = useContentTranslation();
  switch (r.key) {
    case "reason.fitnessOk":
    case "reason.fitnessEasier":
    case "reason.fitnessUp":
    case "reason.fitnessHard":
      return <>{t(r.key, { level: t(`diff.${r.difficulty}`) })}</>;
    case "reason.durationOk":
    case "reason.durationOff":
      return <>{t(r.key, { days: r.days === 1 ? t("card.dayHike") : t("card.days", { n: r.days }) })}</>;
    case "reason.budgetOk":
    case "reason.budgetOver":
      return <>{t(r.key, { price: price(r.pkr) })}</>;
    case "reason.dateOk":
    case "reason.dateOff":
      return <>{t(r.key, { date: tr(r.dateLabel) })}</>;
    case "reason.fewSeats":
      return <>{t(r.key, { n: r.n })}</>;
    default:
      return <>{t(r.key)}</>;
  }
}
