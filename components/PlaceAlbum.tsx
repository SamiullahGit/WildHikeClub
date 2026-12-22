"use client";

import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { GalleryItem, PlaceRatingSummary } from "@/lib/types";
import { Dialog } from "./Dialog";
import { useLocale } from "./LocaleProvider";
import { useContentTranslation } from "./ContentTranslation";
import { RatePlace } from "./PlaceRating";

const darkBtn = { color: "#fff", borderColor: "#555" };

/** Full-page album for one place: large photos (no captions), each opens full size; members can rate the place. */
export function PlaceAlbum({ name, slug, photos, rating }: { name: string; slug: string; photos: GalleryItem[]; rating?: PlaceRatingSummary }) {
  const { t } = useLocale();
  const { tr } = useContentTranslation();
  const [index, setIndex] = useState<number | null>(null);
  const photo = index !== null ? photos[index] : null;
  const count = photos.length;

  const step = useCallback(
    (d: number) => setIndex((i) => (i === null ? i : (i + d + count) % count)),
    [count],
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

  return (
    <section className="sec">
      <Link className="text-link album-back" href="/gallery">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {t("gallery.back")}
      </Link>
      <h1>{tr(name)}</h1>
      <p>{count === 1 ? t("gallery.onePhoto") : t("gallery.photos", { n: count })}</p>

      <RatePlace slug={slug} name={tr(name)} initial={rating} />

      <div className="cats album-grid">
        {photos.map((g, i) => (
          // The description is for screen readers only; the photo speaks for itself on screen.
          <button key={g.id} type="button" className="cat" onClick={() => setIndex(i)} aria-label={tr(g.title)}>
            <img src={g.image_url} alt="" loading="lazy" />
          </button>
        ))}
      </div>

      <Dialog open={photo !== null} onClose={() => setIndex(null)} className="lb" labelledBy="lb-title">
        {photo ? (
          <>
            <img src={photo.image_url} alt={tr(photo.title)} />
            <div style={{ padding: "14px 18px", color: "#fff", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <span id="lb-title">
                {tr(name)}
                {count > 1 ? ` · ${index! + 1} / ${count}` : ""}
              </span>
              <span style={{ display: "flex", gap: 8 }}>
                {count > 1 ? (
                  <>
                    <button className="btn g" style={darkBtn} aria-label={t("gallery.prev")} title={t("gallery.prev")} onClick={() => step(-1)}>
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button className="btn g" style={darkBtn} aria-label={t("gallery.next")} title={t("gallery.next")} onClick={() => step(1)}>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                ) : null}
                <button className="btn g" style={darkBtn} onClick={() => setIndex(null)}>
                  {t("common.close")}
                </button>
              </span>
            </div>
          </>
        ) : null}
      </Dialog>
    </section>
  );
}
