export default function DashboardLoading() {
  return (
    <div className="page-container space-y-6 animate-in fade-in duration-150" aria-busy="true">
      <div className="h-10 w-56 animate-pulse rounded-lg bg-slate-200/80" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-xl border border-slate-200/80 bg-white"
          />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-xl border border-slate-200/80 bg-white" />
    </div>
  )
}
