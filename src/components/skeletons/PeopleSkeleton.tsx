/** The popular-people page while it is still loading. */
export function PeopleSkeleton() {
  return (
    <div className="pb-8">
      {/* Banner skeleton: title on the left, spotlight card on the right */}
      <div className="relative -mt-16">
        <div className="page-container pb-12 pt-28 sm:pb-16 sm:pt-32">
          <div className="flex flex-col gap-10 lg:flex-row lg:items-end lg:justify-between lg:gap-16">
            <div className="w-full max-w-2xl">
              <div className="skeleton mb-4 h-3 w-28 rounded-full" />
              <div className="skeleton h-12 w-4/5 rounded-xl sm:h-14 lg:h-16" />
              <div className="skeleton mt-5 h-4 w-full max-w-md rounded-full" />
            </div>

            {/* Spotlight */}
            <div className="flex w-full max-w-lg items-center gap-5 rounded-2xl bg-surface p-3 pr-5 ring-1 ring-inset ring-line sm:gap-6 sm:p-4 sm:pr-6 lg:w-[28rem] lg:shrink-0">
              <div className="skeleton aspect-[2/3] w-28 shrink-0 rounded-xl sm:w-32 lg:w-40" />
              <div className="min-w-0 flex-1 space-y-3">
                <div className="skeleton h-3 w-36 rounded-full" />
                <div className="skeleton h-8 w-48 max-w-full rounded-lg" />
                <div className="skeleton h-3.5 w-20 rounded-full" />
                <div className="flex gap-1.5 pt-1">
                  <div className="skeleton h-7 w-20 rounded-full" />
                  <div className="skeleton h-7 w-24 rounded-full" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="page-container">
        {/* Filter chips */}
        <div className="mb-8 flex flex-wrap items-center gap-2 sm:mb-10">
          {[64, 88, 104, 120].map((w, i) => (
            <div
              key={i}
              className="skeleton h-10 rounded-full"
              style={{ width: `${w}px` }}
            />
          ))}
        </div>

        {/* Grid */}
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-10 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {Array.from({ length: 18 }).map((_, i) => (
            <div key={i}>
              <div className="skeleton aspect-[2/3] w-full rounded-xl" />
              <div className="skeleton mt-3 h-3.5 w-4/5 rounded-full" />
              <div className="skeleton mt-2 h-3 w-1/2 rounded-full" />
              <div className="skeleton mt-2 h-3 w-full rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
