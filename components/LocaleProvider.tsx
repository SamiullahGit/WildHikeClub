"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { FALLBACK_RATES, convertFromPkr, formatMoney, getCurrency, type Currency } from "@/lib/currency";
import { HTML_LANG, LOADERS, RTL_LANGS, en, translate, type Dict, type DictKey, type TVars } from "@/lib/i18n";
import type { RatesPayload } from "@/lib/types";

type LocaleContextValue = {
  lang: string;
  currency: string;
  currencyMeta: Currency;
  rates: Record<string, number>;
  ratesSource: RatesPayload["source"];
  setLang: (code: string) => void;
  setCurrency: (code: string) => void;
  /** Convert a PKR amount to the selected currency. */
  convert: (pkr: number) => number;
  /** Format a PKR amount in the selected currency, e.g. "$29". */
  price: (pkr: number) => string;
  /** Translate a UI string into the selected language. */
  t: (key: DictKey, vars?: TVars) => string;
  dir: "ltr" | "rtl";
};

const LocaleContext = createContext<LocaleContextValue | null>(null);
const STORAGE_KEY = "wild-locale";

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState("EN");
  const [dict, setDict] = useState<Dict>(en);
  const [currency, setCurrencyState] = useState("PKR");
  const [rates, setRates] = useState<Record<string, number>>(FALLBACK_RATES);
  const [ratesSource, setRatesSource] = useState<RatesPayload["source"]>("fallback");

  // Restore saved preferences.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as { lang?: string; currency?: string } | null;
      if (saved?.lang) setLangState(saved.lang);
      if (saved?.currency) setCurrencyState(getCurrency(saved.currency).code);
    } catch {
      /* storage unavailable — keep defaults */
    }
  }, []);

  // Load the selected language's strings (each language is a separate chunk).
  useEffect(() => {
    const load = LOADERS[lang];
    if (!load) {
      setDict(en);
      return;
    }
    let cancelled = false;
    load()
      .then((m) => !cancelled && setDict(m.default))
      .catch(() => !cancelled && setDict(en));
    return () => {
      cancelled = true;
    };
  }, [lang]);

  // Live rates (the server caches them for an hour and falls back to static rates).
  useEffect(() => {
    let cancelled = false;
    fetch("/api/rates")
      .then((r) => (r.ok ? (r.json() as Promise<RatesPayload>) : Promise.reject(new Error("rates"))))
      .then((data) => {
        if (cancelled) return;
        setRates({ ...FALLBACK_RATES, ...data.rates });
        setRatesSource(data.source);
      })
      .catch(() => {
        /* keep fallback rates */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const dir: "ltr" | "rtl" = RTL_LANGS.has(lang) ? "rtl" : "ltr";

  useEffect(() => {
    const html = document.documentElement;
    html.lang = HTML_LANG[lang] ?? lang.toLowerCase();
    html.dir = dir;
  }, [lang, dir]);

  const persist = (next: { lang: string; currency: string }) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const setLang = useCallback(
    (code: string) => {
      setLangState(code);
      persist({ lang: code, currency });
    },
    [currency],
  );

  const setCurrency = useCallback(
    (code: string) => {
      setCurrencyState(code);
      persist({ lang, currency: code });
    },
    [lang],
  );

  const value = useMemo<LocaleContextValue>(() => {
    const convert = (pkr: number) => convertFromPkr(pkr, currency, rates);
    return {
      lang,
      currency,
      currencyMeta: getCurrency(currency),
      rates,
      ratesSource,
      setLang,
      setCurrency,
      convert,
      price: (pkr: number) => formatMoney(convert(pkr), currency),
      t: (key, vars) => translate(dict, key, vars),
      dir,
    };
  }, [lang, currency, rates, ratesSource, setLang, setCurrency, dict, dir]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error("useLocale must be used inside <LocaleProvider>");
  return ctx;
}

export function useT() {
  return useLocale().t;
}

/** Translated text for use inside Server Components. */
export function T({ k, vars }: { k: DictKey; vars?: TVars }) {
  return <>{useLocale().t(k, vars)}</>;
}
