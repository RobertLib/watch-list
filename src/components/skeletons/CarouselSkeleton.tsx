interface CarouselSkeletonProps {
  titleWidth?: string;
  itemCount?: number;
}

/**
 * A carousel row before its titles arrive: the heading and a row of posters
 * with their captions, the same size as the cards that replace them.
 */
export function CarouselSkeleton({
  titleWidth = "w-48",
  itemCount = 8,
}: CarouselSkeletonProps) {
  return (
    <div aria-hidden="true">
      <div className={`skeleton mb-6 h-8 rounded-xl ${titleWidth}`} />
      <div className="flex gap-3 overflow-hidden sm:gap-4">
        {Array.from({ length: itemCount }).map((_, i) => (
          <div key={i} className="w-[9.5rem] shrink-0 sm:w-44 lg:w-48">
            <div className="skeleton aspect-[2/3] rounded-xl" />
            <div className="skeleton mt-3 h-3.5 w-4/5 rounded-full" />
            <div className="skeleton mt-2 h-3 w-1/2 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
