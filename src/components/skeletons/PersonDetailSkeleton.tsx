/**
 * The person page while it is still loading. `heading` is its `<h1>` until the
 * name replaces it – see `MediaDetailSkeleton` for why there is one at all.
 *
 * Laid out on the page's own grid (`PersonContent`): portrait and personal
 * info on the left from `lg` up, beside the name on a phone.
 */
export function PersonDetailSkeleton({ heading }: { heading: string }) {
  return (
    <div className="pb-8">
      <div className="page-container pt-8 sm:pt-10">
        {/* Breadcrumb skeleton */}
        <div className="skeleton h-4 w-48 rounded-full" />

        <div className="mt-8 grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-5 gap-y-10 sm:mt-10 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-x-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-x-12 xl:grid-cols-[18rem_minmax(0,1fr)] xl:gap-x-16">
          {/* Sidebar */}
          <div className="contents lg:block">
            <div className="skeleton order-1 aspect-[2/3] w-full rounded-2xl lg:order-none" />
            <div className="panel order-4 col-span-2 p-5 sm:p-6 lg:order-none lg:mt-8">
              <div className="skeleton mb-5 h-5 w-1/2 rounded-full" />
              <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-1 lg:gap-y-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i}>
                    <div className="skeleton mb-2 h-3 w-1/3 rounded-full" />
                    <div className="skeleton h-4 w-2/3 rounded-full" />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Main content */}
          <div className="contents lg:block lg:min-w-0">
            <div className="order-2 min-w-0 self-end lg:order-none lg:self-auto">
              <div className="skeleton mb-3 h-3 w-24 rounded-full sm:mb-4" />
              <h1 className="skeleton h-10 w-4/5 rounded-xl sm:h-14 xl:h-16">
                <span className="sr-only">{heading}</span>
              </h1>
            </div>

            <div className="order-3 col-span-2 lg:order-none lg:mt-10">
              <div className="skeleton mb-5 h-7 w-36 rounded-lg" />
              <div className="max-w-prose space-y-3">
                {[96, 100, 92, 98, 88, 64].map((w, i) => (
                  <div
                    key={i}
                    className="skeleton h-4 rounded-full"
                    style={{ width: `${w}%` }}
                  />
                ))}
              </div>
            </div>

            <div className="order-5 col-span-2 lg:order-none lg:mt-14">
              <div className="skeleton mb-6 h-7 w-32 rounded-lg" />
              <div className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-6 sm:gap-x-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i}>
                    <div className="skeleton aspect-[2/3] rounded-xl" />
                    <div className="skeleton mt-3 h-3 w-4/5 rounded-full" />
                    <div className="skeleton mt-2 h-3 w-1/3 rounded-full" />
                  </div>
                ))}
              </div>
            </div>

            {/* Filmography */}
            <div className="order-6 col-span-2 lg:order-none lg:mt-14">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <div className="skeleton h-8 w-40 rounded-lg" />
                <div className="flex gap-2">
                  <div className="skeleton h-11 w-56 rounded-full" />
                  <div className="skeleton h-11 w-32 rounded-full" />
                </div>
              </div>
              <div className="panel divide-y divide-line overflow-hidden">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 px-3 py-2.5 sm:gap-4 sm:px-4"
                  >
                    <div className="skeleton h-4 w-10 shrink-0 rounded-full" />
                    <div className="skeleton h-15 w-10 shrink-0 rounded-md" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="skeleton h-4 w-3/5 rounded-full" />
                      <div className="skeleton h-3 w-1/3 rounded-full" />
                    </div>
                    <div className="skeleton h-4 w-10 shrink-0 rounded-full" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
