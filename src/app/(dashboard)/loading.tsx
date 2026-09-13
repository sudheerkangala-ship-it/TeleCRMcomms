export default function DashboardLoading() {
  return (
    <div className="w-full space-y-4 animate-pulse">
      {/* Top Header / Action Row Skeleton */}
      <div className="flex items-center justify-between gap-3 pb-1">
        <div className="space-y-1.5">
          <div className="h-5 w-44 bg-zinc-200 dark:bg-zinc-800 rounded-md" />
          <div className="h-3 w-64 bg-zinc-100 dark:bg-zinc-800/60 rounded" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-8 w-24 bg-zinc-200 dark:bg-zinc-800 rounded-md" />
          <div className="h-8 w-28 bg-[#003882]/20 dark:bg-[#003882]/40 rounded-md" />
        </div>
      </div>

      {/* KPI Stats Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <div className="h-3 w-20 bg-zinc-200 dark:bg-zinc-800 rounded" />
              <div className="h-6 w-6 rounded-md bg-zinc-100 dark:bg-zinc-800/80" />
            </div>
            <div className="h-6 w-28 bg-zinc-200 dark:bg-zinc-800 rounded" />
            <div className="h-2.5 w-36 bg-zinc-100 dark:bg-zinc-800/50 rounded" />
          </div>
        ))}
      </div>

      {/* Table / Main Content Area Skeleton */}
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm overflow-hidden">
        {/* Table Header Controls */}
        <div className="p-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div className="h-8 w-60 bg-zinc-100 dark:bg-zinc-800 rounded-md" />
          <div className="flex items-center gap-2">
            <div className="h-8 w-20 bg-zinc-100 dark:bg-zinc-800 rounded-md" />
            <div className="h-8 w-20 bg-zinc-100 dark:bg-zinc-800 rounded-md" />
          </div>
        </div>

        {/* Table Rows Skeleton */}
        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/60">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="p-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-1">
                <div className="w-8 h-8 rounded-full bg-zinc-200 dark:bg-zinc-800 shrink-0" />
                <div className="space-y-1.5 flex-1 max-w-xs">
                  <div className="h-3.5 w-32 bg-zinc-200 dark:bg-zinc-800 rounded" />
                  <div className="h-2.5 w-24 bg-zinc-100 dark:bg-zinc-800/60 rounded" />
                </div>
              </div>
              <div className="hidden sm:block h-3 w-28 bg-zinc-100 dark:bg-zinc-800/70 rounded" />
              <div className="hidden md:block h-5 w-20 bg-zinc-100 dark:bg-zinc-800/80 rounded-full" />
              <div className="h-3 w-20 bg-zinc-100 dark:bg-zinc-800/70 rounded" />
              <div className="h-7 w-16 bg-zinc-100 dark:bg-zinc-800 rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
