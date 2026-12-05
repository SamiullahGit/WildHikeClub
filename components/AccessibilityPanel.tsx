"use client";

import {
  ALargeSmall, AArrowUp, BookOpen, CircleHelp, Contrast, Droplet, Droplets, Eye, Heading, ImageOff, Link2, Minus, Moon,
  MousePointer2, MousePointerClick, Palette, Pause, Plus, RotateCcw, Ruler, ScanLine, Sun, SunMoon, Target, Type,
  UnfoldVertical, X, Zap, type LucideIcon,
} from "lucide-react";
import { createContext, useContext, useState, type ReactNode } from "react";
import type { DictKey } from "@/lib/i18n";
import { Dialog } from "./Dialog";
import { useDisplayPrefs, type DisplayPrefs, type Level, type ProfileId } from "./DisplayPrefs";
import { useLocale } from "./LocaleProvider";

const OpenPanelContext = createContext<() => void>(() => undefined);

/** Lets the navbar button, footer link and dashboard open the same panel. */
export function AccessibilityPanelProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <OpenPanelContext.Provider value={() => setOpen(true)}>
      {children}
      <AccessibilityPanel open={open} onClose={() => setOpen(false)} />
    </OpenPanelContext.Provider>
  );
}

export const useOpenAccessibilityPanel = () => useContext(OpenPanelContext);

const PROFILE_LIST: { id: Exclude<ProfileId, "none">; icon: LucideIcon; label: DictKey }[] = [
  { id: "visual", icon: Eye, label: "a11y.pVisual" },
  { id: "seizure", icon: Zap, label: "a11y.pSeizure" },
  { id: "colorblind", icon: Contrast, label: "a11y.pColorblind" },
  { id: "adhd", icon: Target, label: "a11y.pAdhd" },
  { id: "dyslexia", icon: ALargeSmall, label: "a11y.pDyslexia" },
  { id: "learning", icon: BookOpen, label: "a11y.pLearning" },
];

const COLOR_LIST: { value: DisplayPrefs["color"]; icon: LucideIcon; label: DictKey }[] = [
  { value: "dark", icon: Moon, label: "a11y.cDark" },
  { value: "light", icon: Sun, label: "a11y.cLight" },
  { value: "invert", icon: SunMoon, label: "a11y.cInvert" },
  { value: "high", icon: Contrast, label: "a11y.cHigh" },
  { value: "highsat", icon: Droplet, label: "a11y.cHighSat" },
  { value: "lowsat", icon: Droplets, label: "a11y.cLowSat" },
  { value: "mono", icon: Palette, label: "a11y.cMono" },
];

/**
 * Accessibility toolbar: a side drawer with one-click profiles plus content,
 * colour and orientation adjustments. Every option is a toggle (aria-pressed);
 * choosing it again turns it off, and "Reset settings" clears everything.
 */
export function AccessibilityPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLocale();
  const { prefs, togglePref, setPref, applyProfile, reset, isCustomized } = useDisplayPrefs();
  const [showHelp, setShowHelp] = useState(false);

  return (
    <Dialog open={open} onClose={onClose} className="a11y-drawer" labelledBy="a11yTitle">
      <div className="a11y-d">
        <header className="a11y-d-top">
          <h2 id="a11yTitle" className="vh">
            {t("a11y.open")}
          </h2>
          <button type="button" className="a11y-d-topbtn" onClick={reset} disabled={!isCustomized}>
            <RotateCcw aria-hidden /> {t("a11y.resetSettings")}
          </button>
          <button type="button" className="a11y-d-topbtn" onClick={onClose}>
            <X aria-hidden /> {t("common.close")}
          </button>
        </header>

        <div className="a11y-d-body">
          <Section title={t("a11y.profiles")}>
            <div className="a11y-profiles">
              {PROFILE_LIST.map(({ id, icon: Icon, label }) => (
                <button key={id} type="button" className="a11y-profile" aria-pressed={prefs.profile === id} onClick={() => applyProfile(id)}>
                  <Icon aria-hidden /> {t(label)}
                </button>
              ))}
            </div>
          </Section>

          <Section title={t("a11y.content")}>
            <div className="a11y-grid">
              <Tile icon={Type} label={t("a11y.readable")} on={prefs.font === "readable"} onClick={() => togglePref("font", "readable")} />
              <Tile icon={ALargeSmall} label={t("a11y.dyslexic")} sub="OpenDyslexic" on={prefs.font === "dyslexic"} onClick={() => togglePref("font", "dyslexic")} />
              <Tile icon={Heading} label={t("a11y.headings")} on={prefs.headings === "on"} onClick={() => togglePref("headings", "on")} />
              <Tile icon={Link2} label={t("a11y.links")} on={prefs.links === "on"} onClick={() => togglePref("links", "on")} />
              <Tile icon={MousePointerClick} label={t("a11y.buttons")} on={prefs.buttons === "on"} onClick={() => togglePref("buttons", "on")} />
              <Tile icon={ImageOff} label={t("a11y.hideImages")} on={prefs.images === "hide"} onClick={() => togglePref("images", "hide")} />
            </div>
            <Steps icon={AArrowUp} label={t("a11y.textSize")} value={prefs.text} onChange={(v) => setPref("text", v)} />
            <Steps icon={UnfoldVertical} label={t("a11y.textSpacing")} value={prefs.spacing} onChange={(v) => setPref("spacing", v)} />
          </Section>

          <Section title={t("a11y.colors")}>
            <div className="a11y-grid">
              {COLOR_LIST.map(({ value, icon, label }) => (
                <Tile key={value} icon={icon} label={t(label)} on={prefs.color === value} onClick={() => togglePref("color", value)} />
              ))}
            </div>
          </Section>

          <Section title={t("a11y.orientation")}>
            <div className="a11y-grid">
              <Tile icon={Ruler} label={t("a11y.guide")} on={prefs.guide === "line"} onClick={() => togglePref("guide", "line")} />
              <Tile icon={ScanLine} label={t("a11y.mask")} on={prefs.guide === "mask"} onClick={() => togglePref("guide", "mask")} />
              <Tile icon={MousePointer2} label={t("a11y.cursorBlack")} on={prefs.cursor === "black"} onClick={() => togglePref("cursor", "black")} />
              <Tile icon={MousePointer2} label={t("a11y.cursorWhite")} on={prefs.cursor === "white"} onClick={() => togglePref("cursor", "white")} iconClass="hollow" />
              <Tile icon={Pause} label={t("a11y.stopAnim")} on={prefs.motion === "reduced"} onClick={() => togglePref("motion", "reduced")} />
            </div>
          </Section>

          {showHelp ? (
            <p className="a11y-help" role="note">
              {t("a11y.helpText")}
            </p>
          ) : null}
        </div>

        <footer className="a11y-d-foot">
          <button type="button" className="a11y-d-topbtn" aria-expanded={showHelp} onClick={() => setShowHelp((v) => !v)}>
            <CircleHelp aria-hidden /> {t("a11y.help")}
          </button>
        </footer>
      </div>
    </Dialog>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useLocale();
  const [open, setOpen] = useState(true);
  const id = `a11y-sec-${title.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <section className="a11y-sec">
      <div className="a11y-sec-head">
        <h3>{title}</h3>
        <button type="button" className="a11y-sec-toggle" aria-expanded={open} aria-controls={id} aria-label={open ? t("a11y.collapse") : t("a11y.expand")} onClick={() => setOpen((o) => !o)}>
          {open ? <Minus aria-hidden /> : <Plus aria-hidden />}
        </button>
      </div>
      <div id={id} hidden={!open}>
        {children}
      </div>
    </section>
  );
}

function Tile({ icon: Icon, label, sub, on, onClick, iconClass }: { icon: LucideIcon; label: string; sub?: string; on: boolean; onClick: () => void; iconClass?: string }) {
  return (
    <button type="button" className="a11y-tile" aria-pressed={on} onClick={onClick}>
      <Icon aria-hidden className={iconClass} />
      <span>{label}</span>
      {sub ? <small>{sub}</small> : null}
    </button>
  );
}

/** "+ / ++ / +++" level picker; pressing the active level again returns to normal. */
function Steps({ icon: Icon, label, value, onChange }: { icon: LucideIcon; label: string; value: Level; onChange: (v: Level) => void }) {
  const { t } = useLocale();
  return (
    <div className="a11y-steps" role="group" aria-label={label}>
      <div className="a11y-steps-label">
        <Icon aria-hidden /> {label}
      </div>
      <div className="a11y-steps-row">
        {(["1", "2", "3"] as const).map((lv) => (
          <button
            key={lv}
            type="button"
            aria-pressed={value === lv}
            aria-label={t("a11y.level", { name: label, n: lv })}
            onClick={() => onChange(value === lv ? "0" : lv)}
          >
            {"+".repeat(Number(lv))}
          </button>
        ))}
      </div>
    </div>
  );
}
