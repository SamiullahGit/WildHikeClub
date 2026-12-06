"use client";

import { Check } from "lucide-react";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { DictKey } from "@/lib/i18n";
import { useDisplayPrefs } from "./DisplayPrefs";
import { useLocale } from "./LocaleProvider";

/**
 * "Please wait" feedback for every action that waits on the server
 * (Nielsen #1 — visibility of system status).
 *
 * - Shows after 300 ms, so quick actions don't flash; once shown it stays at
 *   least 700 ms, so it never flickers.
 * - Says what is happening right now, as a short checklist that advances.
 * - Keeps people engaged with a rotating trail tip.
 * - After 10 s it explains the delay instead of looking frozen.
 * - Uses a native modal <dialog>, so it sits above other popups (e.g. the
 *   booking dialog), blocks double-submits and keeps keyboard focus inside.
 */

export type WaitKind = "signin" | "signup" | "reset" | "password" | "signout" | "booking" | "request";
/** Admin screens are English-only, so they pass their own text. */
export type WaitCustom = { title: string; steps: string[] };
export type WaitSpec = WaitKind | WaitCustom;

const STEP_COUNT: Record<WaitKind, number> = { signin: 3, signup: 3, reset: 2, password: 2, signout: 2, booking: 3, request: 2 };
const TIPS: DictKey[] = ["wait.tip1", "wait.tip2", "wait.tip3", "wait.tip4"];
const SHOW_DELAY = 300;
const MIN_VISIBLE = 700;
const STEP_EVERY = 1300;
const SLOW_AFTER = 10_000;
const NAV_SAFETY = 15_000;

type WaitApi = {
  /** Show the overlay for an action. */
  start: (spec: WaitSpec) => void;
  /** Hide it (on error, or when the result is shown on the same page). */
  stop: () => void;
  /** Keep it up until the next page has loaded (use right before router.push/replace). */
  stopOnNavigate: () => void;
  /** start → run → stop. Errors are re-thrown. */
  run: <T>(spec: WaitSpec, fn: () => Promise<T>) => Promise<T>;
};

const WaitContext = createContext<WaitApi | null>(null);

export function useWait(): WaitApi {
  const ctx = useContext(WaitContext);
  if (!ctx) throw new Error("useWait must be used inside <WaitProvider>");
  return ctx;
}

export function WaitProvider({ children }: { children: ReactNode }) {
  const [spec, setSpec] = useState<WaitSpec | null>(null);
  const [visible, setVisible] = useState(false);
  const shownAt = useRef(0);
  const showTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navFrom = useRef<string | null>(null);
  const pathname = usePathname();

  const clearTimers = () => {
    if (showTimer.current) clearTimeout(showTimer.current);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    showTimer.current = hideTimer.current = null;
  };

  const start = useCallback((s: WaitSpec) => {
    clearTimers();
    navFrom.current = null;
    setSpec(s);
    showTimer.current = setTimeout(() => {
      shownAt.current = Date.now();
      setVisible(true);
    }, SHOW_DELAY);
  }, []);

  const stop = useCallback(() => {
    navFrom.current = null;
    if (showTimer.current) {
      // Finished before it was ever shown: nothing to hide.
      clearTimeout(showTimer.current);
      showTimer.current = null;
    }
    const wait = Math.max(0, MIN_VISIBLE - (Date.now() - shownAt.current));
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      setVisible(false);
      setSpec(null);
    }, wait);
  }, []);

  const stopOnNavigate = useCallback(() => {
    navFrom.current = window.location.pathname;
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => stop(), NAV_SAFETY); // never get stuck
  }, [stop]);

  // The new page has rendered: the wait is over.
  useEffect(() => {
    if (navFrom.current !== null && navFrom.current !== pathname) stop();
  }, [pathname, stop]);

  useEffect(() => clearTimers, []);

  const run = useCallback(
    async <T,>(s: WaitSpec, fn: () => Promise<T>) => {
      start(s);
      try {
        return await fn();
      } finally {
        stop();
      }
    },
    [start, stop],
  );

  const api = useMemo<WaitApi>(() => ({ start, stop, stopOnNavigate, run }), [start, stop, stopOnNavigate, run]);

  return (
    <WaitContext.Provider value={api}>
      {children}
      <WaitDialog spec={visible ? spec : null} />
    </WaitContext.Provider>
  );
}

function WaitDialog({ spec }: { spec: WaitSpec | null }) {
  const ref = useRef<HTMLDialogElement>(null);
  const open = spec !== null;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="wait-dg"
      aria-labelledby="waitTitle"
      aria-describedby="waitSteps"
      // Nothing can be cancelled mid-request, so Esc must not hide the status.
      onCancel={(e) => e.preventDefault()}
    >
      {spec ? <WaitBody spec={spec} /> : null}
    </dialog>
  );
}

function WaitBody({ spec }: { spec: WaitSpec }) {
  const { t } = useLocale();
  const { reducedMotion } = useDisplayPrefs();
  const [step, setStep] = useState(0);
  const [slow, setSlow] = useState(false);
  const [tip, setTip] = useState(() => Math.floor(Math.random() * TIPS.length));

  const title = typeof spec === "string" ? t(`wait.${spec}.title` as DictKey) : spec.title;
  const steps =
    typeof spec === "string"
      ? Array.from({ length: STEP_COUNT[spec] }, (_, i) => t(`wait.${spec}.s${i + 1}` as DictKey))
      : spec.steps;

  useEffect(() => {
    // Steps advance on a gentle timer; the last one stays "in progress" until the work is done.
    const id = setInterval(() => setStep((s) => Math.min(s + 1, steps.length - 1)), STEP_EVERY);
    const slowId = setTimeout(() => setSlow(true), SLOW_AFTER);
    const tipId = setInterval(() => setTip((i) => (i + 1) % TIPS.length), 5000);
    return () => {
      clearInterval(id);
      clearTimeout(slowId);
      clearInterval(tipId);
    };
  }, [steps.length]);

  return (
    <div className="wait-card">
      <TrailScene animate={!reducedMotion} />
      <h2 id="waitTitle" className="wait-title" role="status" aria-live="polite">
        {title}
      </h2>
      <ol id="waitSteps" className="wait-steps">
        {steps.map((s, i) => {
          const state = i < step ? "done" : i === step ? "now" : "todo";
          return (
            <li key={i} className={`wait-step ${state}`} aria-current={state === "now" ? "step" : undefined}>
              <span className="wait-dot" aria-hidden>
                {state === "done" ? <Check /> : null}
              </span>
              {s}
            </li>
          );
        })}
      </ol>
      {slow ? (
        <p className="wait-slow" role="status">
          {t("wait.slow")}
        </p>
      ) : (
        <p className="wait-tip" key={tip}>
          {t(TIPS[tip])}
        </p>
      )}
    </div>
  );
}

/** A tiny hiker walking up a trail — friendly motion that shows the app is alive. */
function TrailScene({ animate }: { animate: boolean }) {
  const trail = "M14 76 C 50 74, 64 58, 96 56 S 146 40, 168 30 S 206 20, 222 16";
  return (
    <svg className="wait-scene" viewBox="0 0 236 90" aria-hidden="true">
      <circle cx="38" cy="22" r="10" className="wait-sun" />
      <path d="M0 90 L58 34 L86 58 L124 18 L168 62 L198 40 L236 74 L236 90 Z" className="wait-mtn" />
      <path d="M112 30 L124 18 L136 30 L129 28 L124 33 L118 28 Z" className="wait-snow" />
      <path d={trail} className="wait-trail" />
      <g className="wait-hiker">
        <circle r="7" className="wait-hiker-halo" />
        <circle r="4.5" className="wait-hiker-dot" />
        {animate ? (
          <animateMotion dur="3.2s" repeatCount="indefinite" path={trail} keyPoints="0;1" keyTimes="0;1" calcMode="linear" />
        ) : (
          <animateMotion dur="0.01s" fill="freeze" path={trail} keyPoints="0.55;0.55" keyTimes="0;1" calcMode="linear" />
        )}
      </g>
    </svg>
  );
}
