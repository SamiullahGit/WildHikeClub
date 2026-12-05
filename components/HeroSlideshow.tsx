"use client";

import { MapPin, Pause, Play } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useDisplayPrefs } from "./DisplayPrefs";
import { useLocale } from "./LocaleProvider";
import { useContentTranslation } from "./ContentTranslation";

/**
 * Full-resolution photos of Pakistan (Unsplash License — free for commercial
 * use, no attribution required). Originals are 4000–9720px wide; the browser
 * picks the right size from srcSet, up to 3840px on 4K screens.
 */
export const HERO_SLIDES = [
  { id: "photo-1646514323421-094bb563cd37", place: "Passu Cones, Hunza", pos: "center 42%" },
  { id: "photo-1600112779260-17997d2d409d", place: "Fairy Meadows & Nanga Parbat", pos: "center 45%" },
  { id: "photo-1659553761498-6a8728fbf281", place: "Arang Kel, Neelum Valley", pos: "center 60%" },
  { id: "photo-1562913346-61ae3ab9277e", place: "Attabad Lake, Hunza", pos: "center 50%" },
  { id: "photo-1661596420529-7c7113a133e3", place: "Shangrila Lake, Skardu", pos: "center 50%" },
  { id: "photo-1537854271240-e3aeeabf0ada", place: "Ratti Gali Lake, Neelum Valley", pos: "center 55%" },
  { id: "photo-1574610758891-5b809b6e6e2e", place: "Nanga Parbat by night, Fairy Meadows", pos: "center 60%" },
];

const WIDTHS = [1280, 1920, 2560, 3840];
const INTERVAL_MS = 6500;

const src = (id: string, w: number) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;

export function HeroSlideshow() {
  const { t } = useLocale();
  const { tr } = useContentTranslation();
  const { reducedMotion } = useDisplayPrefs();
  const [index, setIndex] = useState(0);
  // null = follow the motion preference; true/false = the visitor pressed pause/play.
  const [userPaused, setUserPaused] = useState<boolean | null>(null);
  const paused = userPaused ?? reducedMotion;

  // Only mount slides once they're about to be shown, so the page doesn't
  // download all seven 4K photos up front.
  const [mounted, setMounted] = useState<Set<number>>(() => new Set([0, 1]));

  const go = useCallback((i: number) => {
    const n = (i + HERO_SLIDES.length) % HERO_SLIDES.length;
    setIndex(n);
    setMounted((m) => {
      const next = (n + 1) % HERO_SLIDES.length;
      if (m.has(n) && m.has(next)) return m;
      return new Set([...m, n, next]);
    });
  }, []);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") go(index + 1);
    }, INTERVAL_MS);
    return () => clearInterval(id);
  }, [index, go, paused]);

  const current = HERO_SLIDES[index];

  return (
    <>
      {HERO_SLIDES.map((s, i) =>
        mounted.has(i) ? (
          <img
            key={s.id}
            className={`hero-slide${i === index ? " on" : ""}`}
            src={src(s.id, 1920)}
            srcSet={WIDTHS.map((w) => `${src(s.id, w)} ${w}w`).join(", ")}
            sizes="100vw"
            alt={i === index ? tr(s.place) : ""}
            aria-hidden={i !== index}
            loading={i === 0 ? "eager" : "lazy"}
            decoding="async"
            style={{ objectPosition: s.pos }}
          />
        ) : null,
      )}

      <div className="hero-loc">
        <span className="hero-place" aria-live={paused ? "polite" : "off"}>
          <MapPin aria-hidden />
          {tr(current.place)}
        </span>
        <div className="hero-ctrl">
          {/* WCAG 2.2.2: auto-advancing content must be pausable */}
          <button
            type="button"
            className="hero-pause"
            onClick={() => setUserPaused(!paused)}
            aria-label={paused ? t("hero.play") : t("hero.pause")}
            title={paused ? t("hero.play") : t("hero.pause")}
          >
            {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
          </button>
          <div className="hero-dots" role="tablist" aria-label="Hero photos">
            {HERO_SLIDES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={tr(s.place)}
                className={i === index ? "on" : undefined}
                onClick={() => go(i)}
              >
                <span />
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
