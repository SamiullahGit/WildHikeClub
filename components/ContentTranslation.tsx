"use client";

import { Loader2 } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale } from "./LocaleProvider";

/* =====================================================================
   Machine translation for DATABASE content (trip names, places, dates,
   descriptions, itineraries, gallery captions). UI labels use the
   hand-made dictionaries in lib/i18n; this covers everything else.

   tr("Margalla Trail 5 Sunrise Ridge") returns the translation if known,
   otherwise the original — and quietly queues the text. Queued texts are
   fetched in one batch from /api/translate and remembered in
   localStorage, so each sentence is fetched at most once per language.
   ===================================================================== */

type Ctx = { tr: (text: string | null | undefined) => string; isMachine: boolean };
const ContentTranslationContext = createContext<Ctx>({ tr: (t) => t ?? "", isMachine: false });

const storageKey = (lang: string) => `wild-tr-${lang}`;
const MAX_STORED = 3000;

export function ContentTranslationProvider({ children }: { children: ReactNode }) {
  const { lang, t } = useLocale();
  const [map, setMap] = useState<Record<string, string>>({});
  // True while texts are waiting for their translation: a small "Translating…"
  // notice tells visitors the half-English page is still loading (H1).
  const [busy, setBusy] = useState(false);
  const queue = useRef<Set<string>>(new Set());
  const asked = useRef<Set<string>>(new Set()); // already requested this session (avoids loops when unavailable)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const langRef = useRef(lang);
  langRef.current = lang;

  // Load this language's saved translations.
  useEffect(() => {
    queue.current.clear();
    asked.current.clear();
    setBusy(false);
    if (lang === "EN") return setMap({});
    try {
      setMap(JSON.parse(localStorage.getItem(storageKey(lang)) || "{}") as Record<string, string>);
    } catch {
      setMap({});
    }
  }, [lang]);

  const flush = useCallback(async () => {
    timer.current = null;
    const forLang = langRef.current;
    const batch = [...queue.current].slice(0, 60);
    batch.forEach((t) => queue.current.delete(t));
    if (!batch.length || forLang === "EN") return setBusy(false);
    setBusy(true);
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang: forLang, texts: batch }),
      });
      const json = (await res.json()) as { translations?: string[] };
      if (!res.ok || !json.translations || langRef.current !== forLang) return;
      const learned: Record<string, string> = {};
      batch.forEach((src, i) => {
        const tr = json.translations![i];
        if (tr && tr !== src) learned[src] = tr; // only keep real translations
      });
      if (!Object.keys(learned).length) return;
      setMap((m) => {
        const next = { ...m, ...learned };
        try {
          const keys = Object.keys(next);
          const trimmed = keys.length > MAX_STORED ? Object.fromEntries(keys.slice(-MAX_STORED).map((k) => [k, next[k]])) : next;
          localStorage.setItem(storageKey(forLang), JSON.stringify(trimmed));
        } catch {
          /* storage full or unavailable */
        }
        return next;
      });
    } catch {
      /* offline: originals stay */
    } finally {
      if (queue.current.size) timer.current = setTimeout(flush, 30);
      else setBusy(false);
    }
  }, []);

  const tr = useCallback(
    (text: string | null | undefined): string => {
      const s = text ?? "";
      if (!s.trim() || lang === "EN") return s;
      const known = map[s];
      if (known !== undefined) return known;
      if (!asked.current.has(s)) {
        asked.current.add(s);
        queue.current.add(s);
        if (!timer.current) timer.current = setTimeout(flush, 40);
      }
      return s;
    },
    [lang, map, flush],
  );

  const value = useMemo<Ctx>(() => ({ tr, isMachine: lang !== "EN" }), [tr, lang]);
  return (
    <ContentTranslationContext.Provider value={value}>
      {children}
      <div className="tr-busy" role="status" aria-live="polite" hidden={!busy || lang === "EN"}>
        {busy && lang !== "EN" ? (
          <>
            <Loader2 className="animate-spin" aria-hidden /> {t("tr.busy")}
          </>
        ) : null}
      </div>
    </ContentTranslationContext.Provider>
  );
}

/** Translate database content into the visitor's language (falls back to the original). */
export function useContentTranslation() {
  return useContext(ContentTranslationContext);
}
