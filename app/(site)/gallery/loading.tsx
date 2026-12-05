import { GallerySkeleton } from "@/components/Skeletons";

export default function Loading() {
  return (
    <section className="sec" aria-busy="true">
      <div className="sk" style={{ height: 40, width: 260, marginBottom: 12 }} />
      <div className="sk" style={{ height: 16, width: 420, maxWidth: "90%", marginBottom: 26 }} />
      <GallerySkeleton />
    </section>
  );
}
