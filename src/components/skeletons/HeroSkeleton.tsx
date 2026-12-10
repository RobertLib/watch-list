/**
 * The home banner's placeholder: the same box as the banner, so nothing below
 * it moves when the featured title arrives.
 */
export function HeroSkeleton() {
  return (
    <div
      className="relative -mt-16 flex min-h-[min(78svh,52rem)] w-full overflow-hidden sm:min-h-[min(82svh,56rem)] lg:min-h-[min(88vh,60rem)]"
      aria-hidden="true"
    >
      <div className="skeleton absolute inset-0 rounded-none opacity-60" />
      <div className="absolute inset-0 bg-linear-to-r from-canvas via-canvas/70 to-canvas/0" />
      <div className="absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-canvas to-canvas/0" />
      <div className="relative flex w-full items-end pb-14 pt-28 sm:pb-20 lg:pb-24">
        <div className="page-container">
          <div className="max-w-2xl space-y-5">
            <div className="skeleton h-4 w-44 rounded-full" />
            <div className="skeleton h-14 w-4/5 rounded-2xl sm:h-20" />
            <div className="skeleton h-5 w-56 rounded-full" />
            <div className="space-y-2.5 pt-1">
              <div className="skeleton h-4 w-full rounded-full" />
              <div className="skeleton h-4 w-2/3 rounded-full" />
            </div>
            <div className="flex gap-3 pt-3">
              <div className="skeleton h-13 w-32 rounded-full" />
              <div className="skeleton h-13 w-40 rounded-full" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
