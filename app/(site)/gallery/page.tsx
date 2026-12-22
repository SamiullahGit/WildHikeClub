import type { Metadata } from "next";
import { GalleryGrid } from "@/components/GalleryGrid";
import { getGalleryItems, getPlaceRatings } from "@/lib/data";
import { T } from "@/components/LocaleProvider";

export const revalidate = 60;
export const metadata: Metadata = { title: "Trail Gallery" };

export default async function GalleryPage() {
  const [items, ratings] = await Promise.all([getGalleryItems(), getPlaceRatings()]);
  return (
    <section className="sec">
      <h1><T k="gallery.title" /></h1>
      <p><T k="gallery.desc" /></p>
      <GalleryGrid items={items} ratings={ratings} />
    </section>
  );
}
