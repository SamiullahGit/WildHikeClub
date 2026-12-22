"use client";

import Link from "next/link";
import { useMemo } from "react";
import { groupByPlace } from "@/lib/gallery";
import type { GalleryItem, PlaceRatingSummary } from "@/lib/types";
import { useLocale } from "./LocaleProvider";
import { useContentTranslation } from "./ContentTranslation";
import { RatingBadge } from "./PlaceRating";

/** One large cover per place, with its star rating; each opens that place's own album page. */
export function GalleryGrid({ items, ratings = {} }: { items: GalleryItem[]; ratings?: Record<string, PlaceRatingSummary> }) {
  const { t } = useLocale();
  const { tr } = useContentTranslation();
  const places = useMemo(() => groupByPlace(items), [items]);

  if (!items.length) return <p className="meta">{t("gallery.empty")}</p>;

  return (
    <div className="cats places">
      {places.map((p) => (
        <Link key={p.slug} className="cat" href={`/gallery/${p.slug}`}>
          <img src={p.photos[0].image_url} alt="" loading="lazy" />
          <div className="place-info">
            <div>
              <h2>{tr(p.name)}</h2>
              <span className="place-count">{p.photos.length === 1 ? t("gallery.onePhoto") : t("gallery.photos", { n: p.photos.length })}</span>
            </div>
            <RatingBadge summary={ratings[p.slug]} />
          </div>
        </Link>
      ))}
    </div>
  );
}
