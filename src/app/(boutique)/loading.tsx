export default function Loading() {
  return (
    <div className="wrap py-10" role="status" aria-label="Chargement">
      <div className="h-9 w-72 max-w-full animate-pulse rounded-lg bg-surface" />
      <div className="mt-8 grid grid-cols-2 gap-5 md:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="aspect-[4/5] animate-pulse rounded-xl bg-surface" />)}</div>
    </div>
  );
}
