export default function AdminLoading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="sk mb-3 h-9 w-64" />
      <div className="sk mb-8 h-4 w-96 max-w-full" />
      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="sk h-[118px] rounded-[20px]" />
        ))}
      </div>
      <div className="sk h-[360px] rounded-[20px]" />
    </div>
  );
}
