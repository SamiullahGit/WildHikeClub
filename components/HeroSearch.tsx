"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { DIFFICULTIES } from "@/lib/types";
import { useLocale } from "./LocaleProvider";

/** Hero search — sends free-text queries to /search, where smart search interprets them. */
export function HeroSearch() {
  const router = useRouter();
  const { t } = useLocale();
  const [query, setQuery] = useState("");
  const [diff, setDiff] = useState("all");

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (diff !== "all") params.set("diff", diff);
    const qs = params.toString();
    router.push(`/search${qs ? `?${qs}` : ""}`);
  };

  return (
    <form className="hs" onSubmit={onSubmit} role="search">
      <label className="vh" htmlFor="hq">
        {t("hero.searchLabel")}
      </label>
      <input id="hq" type="search" placeholder={t("search.smartPlaceholder")} value={query} onChange={(e) => setQuery(e.target.value)} />
      <select aria-label={t("filter.all")} value={diff} onChange={(e) => setDiff(e.target.value)}>
        <option value="all">{t("hero.allLevels")}</option>
        {DIFFICULTIES.map((d) => (
          <option key={d} value={d}>
            {t(`diff.${d}`)}
          </option>
        ))}
      </select>
      <button className="btn" type="submit">
        {t("hero.find")}
      </button>
    </form>
  );
}
