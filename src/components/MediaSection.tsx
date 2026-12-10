"use client";

import { cn } from "@/lib/utils";
import { MediaItem } from "@/types/tmdb";
import { MediaGrid } from "./MediaGrid";
import { ViewModeToggle } from "./ViewModeToggle";

interface MediaSectionProps {
  title: string;
  items: MediaItem[];
  loading?: boolean;
  className?: string;
  size?: "small" | "medium" | "large";
  emptyMessage?: string;
  /**
   * Shows the card/list switch above the listing. Reserved for the main listing
   * of a page – the switch applies to every section, so one per page is enough.
   */
  showViewToggle?: boolean;
}

export function MediaSection({
  title,
  items,
  loading = false,
  className,
  size = "medium",
  // Left to `MediaGrid`, which says it in the page's language.
  emptyMessage,
  showViewToggle = false,
}: MediaSectionProps) {
  // No outer margin: the page stacks its sections (`space-y-*`), and a section
  // followed by its own "Load More" sits closer to it than to the next section.
  return (
    <section className={cn(className)}>
      {(title || showViewToggle) && (
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4 sm:mb-6">
          {title && <h2 className="section-title">{title}</h2>}
          {showViewToggle && <ViewModeToggle className="ml-auto" />}
        </div>
      )}
      <MediaGrid
        items={items}
        loading={loading}
        size={size}
        emptyMessage={emptyMessage}
      />
    </section>
  );
}
