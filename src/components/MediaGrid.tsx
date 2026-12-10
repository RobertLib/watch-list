"use client";

import { MediaItem } from "@/types/tmdb";
import { MemoizedMediaCard } from "./MediaCard";
import { MemoizedMediaListRow } from "./MediaListRow";
import { useViewMode } from "@/hooks/useViewMode";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/LocaleProvider";

// Count columns from the space this listing actually has: comparison lists can
// occupy only half the page even on a wide viewport.
const GRID_CLASS = "grid gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-9";
const GRID_SIZE_CLASSES = {
  small:
    "grid-cols-[repeat(auto-fill,minmax(min(100%,7rem),1fr))] sm:grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))]",
  medium:
    "grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] sm:grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))] lg:grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))]",
  large:
    "grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] sm:grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))]",
};
const LIST_CLASS = "flex flex-col gap-3";

interface MediaGridProps {
  items: MediaItem[];
  loading?: boolean;
  className?: string;
  size?: "small" | "medium" | "large";
  emptyMessage?: string;
  forceShowOverlay?: boolean;
}

export function MediaGrid({
  items,
  loading = false,
  className,
  size = "medium",
  emptyMessage,
  forceShowOverlay = false,
}: MediaGridProps) {
  const t = useT();
  // A stored preference shared by every listing on the page, so switching the
  // layout in one section switches all of them.
  const { viewMode } = useViewMode();
  const isList = viewMode === "list";

  if (loading) {
    return isList ? (
      <div className={cn(LIST_CLASS, className)}>
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="skeleton h-32 w-full rounded-2xl sm:h-[9.75rem]" />
        ))}
      </div>
    ) : (
      <div className={cn(GRID_CLASS, GRID_SIZE_CLASSES[size], className)}>
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i}>
            <div className="skeleton aspect-[2/3] w-full rounded-xl" />
            <div className="skeleton mt-3 h-3.5 w-4/5 rounded-full" />
            <div className="skeleton mt-2 h-3 w-1/2 rounded-full" />
          </div>
        ))}
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="py-12 text-center">
        <p className="text-fg-subtle">
          {emptyMessage ?? t("No items found.", "Nic jsme nenašli.")}
        </p>
      </div>
    );
  }

  if (isList) {
    return (
      <div className={cn(LIST_CLASS, "media-list", className)}>
        {items.map((item, index) => (
          <MemoizedMediaListRow
            key={`${item.id}-${item.media_type}-${index}`}
            item={item}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(GRID_CLASS, GRID_SIZE_CLASSES[size], "media-grid", className)}
    >
      {items.map((item, index) => {
        const key = `${item.id}-${item.media_type}-${index}`;

        return (
          <MemoizedMediaCard
            key={key}
            item={item}
            size={size}
            fluid
            forceShowOverlay={forceShowOverlay}
          />
        );
      })}
    </div>
  );
}
