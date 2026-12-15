export default function DashboardLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <div className="h-4 w-40 animate-pulse rounded bg-white/[.06]" />
      <div className="h-9 w-72 animate-pulse rounded-lg bg-white/[.06]" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-32 animate-pulse rounded-2xl border border-white/[.06] bg-white/[.03]"
          />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-2xl border border-white/[.06] bg-white/[.03]" />
      <span className="sr-only">Loading dashboard…</span>
    </div>
  );
}
