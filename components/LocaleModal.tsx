"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CURRENCIES, LANGUAGES } from "@/lib/currency";
import { Dialog } from "./Dialog";
import { CURRENCY_COUNTRY, FlagIcon } from "./FlagIcon";
import { useLocale } from "./LocaleProvider";

export type PickerMode = "language" | "currency";

type Props = { mode: PickerMode | null; onClose: () => void };

/** Wego-style searchable Language / Currency picker (3-column grid). */
export function LocaleModal({ mode, onClose }: Props) {
  return (
    <Dialog open={mode !== null} onClose={onClose} className="picker-modal" labelledBy="pmTitle">
      {mode ? <PickerBody mode={mode} onClose={onClose} /> : null}
    </Dialog>
  );
}

function PickerBody({ mode, onClose }: { mode: PickerMode; onClose: () => void }) {
  const { lang, currency, setLang, setCurrency, t } = useLocale();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = setTimeout(() => inputRef.current?.focus(), 30);
    return () => clearTimeout(id);
  }, []);

  const isCurrency = mode === "currency";
  const list = isCurrency ? CURRENCIES : LANGUAGES;
  const activeCode = isCurrency ? currency : lang;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    // Currencies also match by country name ("japan" → JPY).
    return list.filter((item) =>
      `${item.code} ${item.name} ${isCurrency ? CURRENCY_COUNTRY[item.code]?.name ?? "" : ""}`.toLowerCase().includes(q),
    );
  }, [list, query, isCurrency]);

  const pick = (code: string) => {
    if (isCurrency) setCurrency(code);
    else setLang(code);
    onClose();
  };

  return (
    <div className="pm-wrap">
      <div className="pm-head">
        <h3 id="pmTitle">{isCurrency ? t("picker.currency") : t("picker.language")}</h3>
        <button type="button" className="pm-close" aria-label={t("common.close")} onClick={onClose}>
          ✕
        </button>
      </div>
      <div className="pm-search-box">
        <div className="pm-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            ref={inputRef}
            type="search"
            placeholder={t("picker.search")}
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t("picker.search")}
          />
        </div>
      </div>
      <div className="pm-grid" role="listbox" aria-label={isCurrency ? t("picker.currency") : t("picker.language")}>
        {filtered.length === 0 ? (
          <div className="pm-empty">{t("picker.empty", { q: query })}</div>
        ) : (
          filtered.map((item) => {
            const selected = item.code === activeCode;
            return (
              <button
                key={item.code}
                type="button"
                className="pm-item"
                role="option"
                aria-selected={selected}
                onClick={() => pick(item.code)}
                title={isCurrency ? CURRENCY_COUNTRY[item.code]?.name : undefined}
              >
                {isCurrency ? <FlagIcon currency={item.code} /> : null}
                <b>{item.code}</b>
                <span>{item.name}</span>
                {selected ? (
                  <span className="pm-check" aria-hidden="true">
                    ✓
                  </span>
                ) : null}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
