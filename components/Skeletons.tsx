export function TripGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid trips-grid" aria-busy="true" aria-label="Loading trips">
      {Array.from({ length: count }, (_, i) => (
        <div className="card" key={i}>
          <div className="sk" style={{ height: 180, borderRadius: 0 }} />
          <div className="bd">
            <div className="sk" style={{ height: 14, width: "55%" }} />
            <div className="sk" style={{ height: 22, width: "85%" }} />
            <div className="sk" style={{ height: 14 }} />
            <div className="sk" style={{ height: 14, width: "70%" }} />
            <div className="sk" style={{ height: 6, marginTop: 6 }} />
            <div className="sk" style={{ height: 26, width: "45%", marginTop: 10 }} />
            <div className="sk" style={{ height: 44, borderRadius: 999, marginTop: 8 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function GallerySkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="ph" aria-busy="true" aria-label="Loading photos">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="sk" style={{ height: 290, borderRadius: 14 }} />
      ))}
    </div>
  );
}

export function SectionSkeleton() {
  return (
    <section className="sec" aria-busy="true">
      <div className="sk" style={{ height: 40, width: 320, maxWidth: "80%", marginBottom: 12 }} />
      <div className="sk" style={{ height: 16, width: 480, maxWidth: "90%", marginBottom: 26 }} />
      <TripGridSkeleton />
    </section>
  );
}
