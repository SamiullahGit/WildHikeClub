import type { Metadata } from "next";
import { GalleryGrid } from "@/components/GalleryGrid";
import { getGalleryItems } from "@/lib/data";
import { T } from "@/components/LocaleProvider";

export const revalidate = 60;
export const metadata: Metadata = { title: "Trail Gallery" };

export default async function GalleryPage() {
  const items = await getGalleryItems();
  return (
    <section className="sec">
      <h2><T k="gallery.title" /></h2>
      <p><T k="gallery.desc" /></p>
      <GalleryGrid items={items} />
    </section>
  );
}
