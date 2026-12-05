"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

/* =====================================================================
   Display & accessibility preferences.
   Each preference is mirrored to a data-* attribute on <html>
   (e.g. data-text="2", data-color="dark"); the CSS does the rest.
   ===================================================================== */

export type ProfileId = "none" | "visual" | "seizure" | "colorblind" | "adhd" | "dyslexia" | "learning";
export type Level = "0" | "1" | "2" | "3";
export type ColorMode = "none" | "dark" | "light" | "invert" | "high" | "highsat" | "lowsat" | "mono";

export type DisplayPrefs = {
  profile: ProfileId;
  text: Level; // text size: + / ++ / +++
  spacing: Level; // line, letter & word spacing
  font: "default" | "readable" | "dyslexic";
  headings: "off" | "on";
  links: "off" | "on";
  buttons: "off" | "on";
  images: "show" | "hide";
  color: ColorMode; // one colour mode at a time
  guide: "none" | "line" | "mask"; // reading guide / reading mask
  cursor: "default" | "black" | "white";
  motion: "full" | "reduced";
};

export const DEFAULT_PREFS: DisplayPrefs = {
  profile: "none",
  text: "0",
  spacing: "0",
  font: "default",
  headings: "off",
  links: "off",
  buttons: "off",
  images: "show",
  color: "none",
  guide: "none",
  cursor: "default",
  motion: "full",
};

/** One-click profiles: ready-made combinations for common needs. */
export const PROFILES: Record<Exclude<ProfileId, "none">, Partial<DisplayPrefs>> = {
  visual: { text: "2", font: "readable", headings: "on", links: "on", color: "high" },
  seizure: { motion: "reduced", color: "lowsat" },
  colorblind: { color: "highsat", links: "on" },
  adhd: { guide: "mask", motion: "reduced" },
  dyslexia: { font: "dyslexic", spacing: "2", guide: "line" },
  learning: { font: "readable", spacing: "1", headings: "on", guide: "line" },
};

const STORAGE_KEY = "wild-display";
const KEYS = Object.keys(DEFAULT_PREFS) as (keyof DisplayPrefs)[];

/** Older saved settings (before the toolbar) → the new format. */
function migrate(p: Record<string, string>): Partial<DisplayPrefs> {
  const out: Record<string, string> = { ...p };
  if (p.text === "large") out.text = "2";
  if (p.text === "xl") out.text = "3";
  if (p.text === "default") out.text = "0";
  if (p.spacing === "on") out.spacing = "2";
  if (p.spacing === "off") out.spacing = "0";
  if (p.contrast === "high") out.color = "light";
  if (p.contrast === "dark") out.color = "dark";
  delete out.contrast;
  return out as Partial<DisplayPrefs>;
}

/**
 * Runs in <head> before first paint so saved preferences never flash in at
 * default size/colour. Mirrors migrate() + applyToDocument() below.
 */
export const DISPLAY_INIT_SCRIPT = `try{var p=JSON.parse(localStorage.getItem("${STORAGE_KEY}")||"{}"),h=document.documentElement,d=${JSON.stringify(
  DEFAULT_PREFS,
)};if(p.text==="large")p.text="2";if(p.text==="xl")p.text="3";if(p.spacing==="on")p.spacing="2";if(p.contrast==="high")p.color="light";if(p.contrast==="dark")p.color="dark";for(var k in d){if(p[k]&&p[k]!==d[k])h.setAttribute("data-"+k,p[k]);}}catch(e){}`;

function applyToDocument(prefs: DisplayPrefs) {
  const html = document.documentElement;
  for (const k of KEYS) {
    if (prefs[k] === DEFAULT_PREFS[k]) html.removeAttribute(`data-${k}`);
    else html.setAttribute(`data-${k}`, prefs[k]);
  }
  html.removeAttribute("data-contrast"); // legacy attribute
}

function save(prefs: DisplayPrefs) {
  applyToDocument(prefs);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}

type Ctx = {
  prefs: DisplayPrefs;
  setPref: <K extends keyof DisplayPrefs>(key: K, value: DisplayPrefs[K]) => void;
  /** Toggle a preference: choosing the active value again switches it back off. */
  togglePref: <K extends keyof DisplayPrefs>(key: K, value: DisplayPrefs[K]) => void;
  applyProfile: (id: Exclude<ProfileId, "none">) => void;
  reset: () => void;
  /** True if the visitor chose "Stop animations" OR their OS asks for reduced motion. */
  reducedMotion: boolean;
  isCustomized: boolean;
};

const DisplayPrefsContext = createContext<Ctx | null>(null);

export function DisplayPrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<DisplayPrefs>(DEFAULT_PREFS);
  const [osReduced, setOsReduced] = useState(false);

  useEffect(() => {
    try {
      const next = { ...DEFAULT_PREFS, ...migrate(JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}")) };
      setPrefs(next);
      applyToDocument(next);
    } catch {
      /* storage unavailable */
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setOsReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setOsReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const commit = useCallback((next: DisplayPrefs) => {
    setPrefs(next);
    save(next);
  }, []);

  const setPref = useCallback<Ctx["setPref"]>(
    (key, value) =>
      setPrefs((p) => {
        const next = { ...p, [key]: value };
        save(next);
        return next;
      }),
    [],
  );

  const togglePref = useCallback<Ctx["togglePref"]>(
    (key, value) => setPref(key, (prefs[key] === value ? DEFAULT_PREFS[key] : value) as DisplayPrefs[typeof key]),
    [prefs, setPref],
  );

  const applyProfile = useCallback(
    (id: Exclude<ProfileId, "none">) => {
      // Choosing the active profile again turns it off.
      commit(prefs.profile === id ? DEFAULT_PREFS : { ...DEFAULT_PREFS, ...PROFILES[id], profile: id });
    },
    [prefs.profile, commit],
  );

  const reset = useCallback(() => commit(DEFAULT_PREFS), [commit]);

  const value = useMemo<Ctx>(
    () => ({
      prefs,
      setPref,
      togglePref,
      applyProfile,
      reset,
      reducedMotion: prefs.motion === "reduced" || osReduced,
      isCustomized: KEYS.some((k) => prefs[k] !== DEFAULT_PREFS[k]),
    }),
    [prefs, setPref, togglePref, applyProfile, reset, osReduced],
  );

  return (
    <DisplayPrefsContext.Provider value={value}>
      {children}
      <ReadingAids mode={prefs.guide} />
    </DisplayPrefsContext.Provider>
  );
}

/** Reading guide (a bar that follows the pointer) or reading mask (dims all but a band). */
function ReadingAids({ mode }: { mode: DisplayPrefs["guide"] }) {
  const [y, setY] = useState<number | null>(null);

  useEffect(() => {
    if (mode === "none") return;
    const move = (e: PointerEvent) => setY(e.clientY);
    const touch = (e: TouchEvent) => {
      if (e.touches[0]) setY(e.touches[0].clientY);
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("touchmove", touch, { passive: true });
    setY((v) => v ?? window.innerHeight / 2);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("touchmove", touch);
    };
  }, [mode]);

  if (mode === "none" || y === null) return null;
  if (mode === "line") {
    return <div className="reading-guide" style={{ transform: `translateY(${y - 6}px)` }} aria-hidden="true" />;
  }
  const band = 120;
  return (
    <>
      <div className="reading-mask top" style={{ height: Math.max(0, y - band / 2) }} aria-hidden="true" />
      <div className="reading-mask bottom" style={{ top: y + band / 2 }} aria-hidden="true" />
    </>
  );
}

export function useDisplayPrefs(): Ctx {
  const ctx = useContext(DisplayPrefsContext);
  if (!ctx) throw new Error("useDisplayPrefs must be used inside <DisplayPrefsProvider>");
  return ctx;
}
