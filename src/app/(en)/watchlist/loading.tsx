/**
 * The watchlist before its page has loaded: the header, the tabs, the toolbar
 * and a grid of posters with their captions, in the shapes that replace them.
 */
export default function Loading() {
  return (
    <div className="page-container pb-16 pt-10 sm:pt-14" aria-hidden="true">
      <div className="skeleton h-3 w-24 rounded-full" />
      <div className="skeleton mt-4 h-12 w-72 max-w-full rounded-2xl sm:h-14" />
      <div className="mt-5 flex gap-2">
        <div className="skeleton h-8 w-32 rounded-full" />
        <div className="skeleton h-8 w-40 rounded-full" />
      </div>

      {/* Tools */}
      <div className="mt-8 flex gap-2 overflow-hidden sm:mt-10">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="skeleton h-10 w-36 shrink-0 rounded-full" />
        ))}
      </div>

      {/* Tabs */}
      <div className="mt-8 flex gap-7 border-b border-line pb-3 sm:mt-10">
        <div className="skeleton h-6 w-28 rounded-full" />
        <div className="skeleton h-6 w-24 rounded-full" />
      </div>

      {/* Toolbar */}
      <div className="mt-8 flex flex-wrap gap-3 sm:mt-10">
        <div className="skeleton h-11 w-full rounded-full sm:w-60" />
        <div className="skeleton h-11 w-full rounded-[0.875rem] sm:w-72" />
        <div className="skeleton h-11 w-48 rounded-[0.875rem]" />
      </div>

      {/* Grid */}
      <div className="mt-10 grid grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] gap-x-3 gap-y-7 sm:grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))] sm:gap-x-5 sm:gap-y-9 lg:grid-cols-[repeat(auto-fill,minmax(min(100%,11.5rem),1fr))]">
        {Array.from({ length: 16 }).map((_, i) => (
          <div key={i}>
            <div className="skeleton aspect-[2/3] rounded-xl" />
            <div className="skeleton mt-3 h-3.5 w-4/5 rounded-full" />
            <div className="skeleton mt-2 h-3 w-1/2 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
