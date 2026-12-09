import type { GalleryItem } from "./types";

export type GalleryPlace = { name: string; slug: string; photos: GalleryItem[] };

/** "Upper Hunza · Oct 2026" -> "Upper Hunza". Photos with the same place share one album. */
export function placeOf(g: GalleryItem) {
  return g.location_label.split("·")[0].trim() || g.title;
}

export function placeSlug(name: string) {
  return (
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "") || "place"
  );
}

/** Items arrive newest first, so each album's cover is its newest photo. */
export function groupByPlace(items: GalleryItem[]): GalleryPlace[] {
  const map = new Map<string, GalleryPlace>();
  for (const g of items) {
    const name = placeOf(g);
    const slug = placeSlug(name);
    const place = map.get(slug);
    if (place) place.photos.push(g);
    else map.set(slug, { name, slug, photos: [g] });
  }
  return [...map.values()];
}
