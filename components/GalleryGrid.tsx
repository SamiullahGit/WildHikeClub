"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { GalleryItem } from "@/lib/types";
import { Dialog } from "./Dialog";
import { useLocale } from "./LocaleProvider";
import { useContentTranslation } from "./ContentTranslation";

export function GalleryGrid({ items }: { items: GalleryItem[] }) {
  const { t } = useLocale();
  const { tr } = useContentTranslation();
  const [index, setIndex] = useState<number | null>(null);
  const item = index !== null ? items[index] : null;

  const step = useCallback(
    (d: number) => setIndex((i) => (i === null ? i : (i + d + items.length) % items.length)),
    [items.length],
  );

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, step]);

  if (!items.length) return <p className="meta">{t("gallery.empty")}</p>;

  return (
    <>
      <div className="ph">
        {items.map((g, i) => (
          <figure
            key={g.id}
            tabIndex={0}
            role="button"
            aria-label={tr(g.title)}
            onClick={() => setIndex(i)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setIndex(i);
              }
            }}
          >
            <img src={g.image_url} alt={tr(g.title)} loading="lazy" />
            <figcaption>
              <strong>{tr(g.title)}</strong>
              <br />
              {tr(g.location_label)}
            </figcaption>
          </figure>
        ))}
      </div>

      <Dialog open={item !== null} onClose={() => setIndex(null)} className="lb">
        {item ? (
          <>
            <img src={item.image_url} alt={tr(item.title)} />
            <div style={{ padding: "14px 18px", color: "#fff", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <span>
                {tr(item.title)} — {tr(item.location_label)}
              </span>
              <span style={{ display: "flex", gap: 8 }}>
                {items.length > 1 ? (
                  <>
                    <button className="btn g" style={{ color: "#fff", borderColor: "#555" }} aria-label="Previous photo" onClick={() => step(-1)}>
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button className="btn g" style={{ color: "#fff", borderColor: "#555" }} aria-label="Next photo" onClick={() => step(1)}>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                ) : null}
                <button className="btn g" style={{ color: "#fff", borderColor: "#555" }} onClick={() => setIndex(null)}>
                  {t("common.close")}
                </button>
              </span>
            </div>
          </>
        ) : null}
      </Dialog>
    </>
  );
}
