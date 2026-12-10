/**
 * The detail page while it is still loading.
 *
 * One skeleton for films and series: the pages differ by a metadata chip and a
 * crew row, which is not worth two near-identical files of placeholder divs.
 *
 * `heading` is the page's `<h1>` until the title's name replaces it – read
 * out, not shown. It is also all the query-string pages (`/movie?id=`) have in
 * their HTML: those are built without knowing which title they will show, so
 * this skeleton is what a crawler gets, and without a heading in it Bing
 * reports every one of them as missing its `<h1>`.
 */
export function MediaDetailSkeleton({ heading }: { heading: string }) {
  return (
    <div>
      {/* Title header: the backdrop under the see-through fixed header, the
          poster beside the title – the same grid as the page it stands in for. */}
      <div className="relative -mt-16">
        {/* Backdrop placeholder */}
        <div className="absolute inset-x-0 top-0 h-[34rem] overflow-hidden sm:h-[38rem] md:inset-y-0 md:h-auto">
          <div className="skeleton absolute inset-0 opacity-60" />
          <div className="absolute inset-0 hidden bg-linear-to-r from-canvas via-canvas/70 to-canvas/0 md:block lg:w-3/4" />
          <div className="absolute inset-x-0 bottom-0 h-[85%] bg-linear-to-t from-canvas via-canvas/80 to-canvas/0 md:h-2/3" />
          <div className="absolute inset-x-0 top-0 h-40 bg-linear-to-b from-canvas/70 to-canvas/0" />
        </div>

        <div className="page-container relative pb-12 pt-24 sm:pb-16 sm:pt-28">
          {/* Breadcrumbs */}
          <div className="skeleton h-4 w-56 max-w-full rounded-full" />

          <div className="mt-8 grid grid-cols-[6.5rem_minmax(0,1fr)] items-end gap-x-5 gap-y-7 sm:mt-10 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-x-7 md:grid-cols-[14rem_minmax(0,1fr)] md:grid-rows-[1fr_auto] md:gap-x-10 md:gap-y-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-x-14">
            {/* Poster Skeleton */}
            <div className="skeleton aspect-2/3 w-full rounded-xl sm:rounded-2xl md:row-span-2 md:self-start" />

            {/* Title block */}
            <div className="min-w-0">
              {/* Title */}
              <h1 className="skeleton h-10 w-11/12 max-w-xl rounded-xl sm:h-14 lg:h-[4.5rem]">
                <span className="sr-only">{heading}</span>
              </h1>

              {/* Tagline */}
              <div className="skeleton mt-4 h-6 w-2/3 max-w-sm rounded-full" />
            </div>

            <div className="col-span-2 min-w-0 self-start md:col-span-1 md:col-start-2">
              {/* Metadata: year(s), runtime, age rating, rating – a series
                  carries more */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <div className="skeleton h-4 w-12 rounded-full" />
                <div className="size-1 rounded-full bg-surface-3" />
                <div className="skeleton h-4 w-16 rounded-full" />
                <div className="size-1 rounded-full bg-surface-3" />
                <div className="skeleton h-6 w-9 rounded-[0.4375rem]" />
                <div className="size-1 rounded-full bg-surface-3" />
                <div className="skeleton h-4 w-28 rounded-full" />
              </div>

              {/* Genre tags */}
              <div className="mt-5 flex gap-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="skeleton h-8 w-20 rounded-full" />
                ))}
              </div>

              {/* Overview section */}
              <div className="mt-6 max-w-3xl">
                <div className="skeleton mb-3 h-3 w-20 rounded-full" />
                <div className="space-y-2.5">
                  <div className="skeleton h-4 w-full rounded-full" />
                  <div className="skeleton h-4 w-11/12 rounded-full" />
                  <div className="skeleton h-4 w-3/4 rounded-full" />
                </div>
              </div>

              {/* Key crew */}
              <div className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
                <div>
                  <div className="skeleton h-3 w-16 rounded-full" />
                  <div className="skeleton mt-2 h-4 w-28 rounded-full" />
                </div>
                <div>
                  <div className="skeleton h-3 w-14 rounded-full" />
                  <div className="skeleton mt-2 h-4 w-36 rounded-full" />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <div className="skeleton h-[3.25rem] w-44 rounded-full" />
                <div className="skeleton h-11 w-40 rounded-full" />
                <div className="skeleton h-11 w-32 rounded-full" />
                <div className="skeleton size-11 rounded-full" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content Section Skeleton */}
      <div className="page-container flex flex-col gap-16 pt-4 sm:gap-20 sm:pt-6">
        <div className="grid gap-16 sm:gap-20 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-10 xl:grid-cols-[minmax(0,1fr)_21rem] xl:gap-14">
          {/* Main Content */}
          <div className="flex min-w-0 flex-col gap-16 sm:gap-20">
            {/* Where to watch */}
            <section>
              <div className="skeleton mb-5 h-8 w-60 max-w-full rounded-lg sm:mb-6" />
              <div className="panel p-5 sm:p-6">
                <div className="skeleton h-4 w-24 rounded-full" />
                <div className="mt-4 flex gap-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="skeleton size-12 rounded-xl" />
                  ))}
                </div>
              </div>
            </section>

            {/* Main Cast Section */}
            <section>
              <div className="skeleton mb-5 h-8 w-40 rounded-lg sm:mb-6" />
              <div className="flex gap-3 overflow-hidden sm:gap-4 lg:grid lg:grid-cols-4 lg:gap-x-4 lg:gap-y-7 xl:grid-cols-6">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="w-[7.25rem] shrink-0 sm:w-36 lg:w-auto">
                    <div className="skeleton aspect-2/3 rounded-xl" />
                    <div className="skeleton mt-3 h-3.5 w-4/5 rounded-full" />
                    <div className="skeleton mt-2 h-3 w-3/5 rounded-full" />
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Sidebar */}
          <div className="flex min-w-0 flex-col gap-5">
            {/* Rating Panel */}
            <div className="panel p-5">
              <div className="skeleton h-5 w-24 rounded-full" />
              <div className="mt-5 flex items-center gap-5">
                <div className="skeleton size-20 shrink-0 rounded-full" />
                <div className="flex-1 space-y-2.5">
                  <div className="skeleton h-8 w-16 rounded-lg" />
                  <div className="skeleton h-3.5 w-24 rounded-full" />
                  <div className="skeleton h-3 w-20 rounded-full" />
                </div>
              </div>
            </div>

            {/* Your rating */}
            <div className="panel p-5">
              <div className="skeleton h-4 w-28 rounded-full" />
              <div className="mt-3 flex gap-1.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="skeleton size-7 rounded-md" />
                ))}
              </div>
            </div>

            {/* Facts panel */}
            <div className="panel p-5 sm:p-6">
              <div className="skeleton h-5 w-40 rounded-full" />
              <div className="mt-3 divide-y divide-line">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="py-3 first:pt-0 last:pb-0">
                    <div className="skeleton h-3 w-1/3 rounded-full" />
                    <div className="skeleton mt-2 h-4 w-2/3 rounded-full" />
                  </div>
                ))}
              </div>
            </div>

            {/* Language Support */}
            <div className="panel p-5 sm:p-6">
              <div className="skeleton h-5 w-36 rounded-full" />
              <div className="mt-4 space-y-2.5">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="skeleton h-4 w-full rounded-full" />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Similar titles */}
        <section>
          <div className="skeleton mb-5 h-8 w-64 max-w-full rounded-lg sm:mb-6" />
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="panel flex gap-4 p-3">
                <div className="skeleton aspect-2/3 w-16 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1 py-0.5">
                  <div className="skeleton h-4 w-3/4 rounded-full" />
                  <div className="skeleton mt-2 h-3 w-12 rounded-full" />
                  <div className="skeleton mt-3 h-3 w-full rounded-full" />
                  <div className="skeleton mt-1.5 h-3 w-5/6 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
