import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PlaceAlbum } from "@/components/PlaceAlbum";
import { getGalleryItems } from "@/lib/data";
import { groupByPlace } from "@/lib/gallery";

export const revalidate = 60;

type Props = { params: { place: string } };

async function findPlace(slug: string) {
  const places = groupByPlace(await getGalleryItems());
  return places.find((p) => p.slug === decodeURIComponent(slug)) ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const place = await findPlace(params.place);
  return { title: place ? `${place.name} · Trail Gallery` : "Trail Gallery" };
}

export default async function GalleryPlacePage({ params }: Props) {
  const place = await findPlace(params.place);
  if (!place) notFound();
  return <PlaceAlbum name={place.name} photos={place.photos} />;
}
