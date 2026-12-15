"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useT } from "@/i18n/LocaleProvider";
import { MediaItem } from "@/types/tmdb";
import { MemoizedMediaCard } from "./MediaCard";
import { cn } from "@/lib/utils";
import { throttle } from "@/lib/throttle";

interface MediaCarouselProps {
  title: string;
  subtitle?: string; // Optional line under the title, e.g. why these items
  items: MediaItem[];
  loading?: boolean;
  className?: string;
  onCardClick?: () => void;
  id?: string; // Unique identifier for scroll position persistence
  /**
   * A row is a section of its page by default. Where the page groups rows under
   * headings of its own – "Movies" and "TV Shows" on the home page – the rows
   * are subsections, and an `h2` there would put them level with the group.
   */
  headingLevel?: 2 | 3;
  /**
   * Wraps or replaces each card – a line under it, a control beside it. Given
   * the card as rendered, so the row's own card stays the default.
   */
  renderItem?: (item: MediaItem, card: React.ReactNode) => React.ReactNode;
}

function CarouselHeader({
  title,
  subtitle,
  headingLevel,
  children,
}: {
  title: string;
  subtitle?: string;
  headingLevel: 2 | 3;
  /** The arrows, at the end of the header row. */
  children?: React.ReactNode;
}) {
  const Heading = headingLevel === 3 ? "h3" : "h2";

  if (!title && !subtitle && !children) return null;

  return (
    <div className="mb-5 flex items-end justify-between gap-4 sm:mb-6">
      <div className="min-w-0">
        {/* Rendered only when there is one: an empty heading is a WCAG
            failure, and the search overlay's row has none. */}
        {title && (
          <Heading
            className={
              headingLevel === 3
                ? "font-display text-2xl leading-tight tracking-[-0.01em] text-fg sm:text-[1.75rem]"
                : "section-title"
            }
          >
            {title}
          </Heading>
        )}
        {subtitle && (
          <p className="mt-1.5 text-sm text-fg-subtle">{subtitle}</p>
        )}
      </div>
      {children && (
        <div className="hidden shrink-0 items-center gap-2 md:flex">{children}</div>
      )}
    </div>
  );
}

const SCROLL_BUTTON_CLASS =
  "grid size-10 place-items-center rounded-full bg-white/[0.06] text-fg ring-1 ring-inset ring-line transition-all duration-200";

/**
 * One of the two arrows. Always mounted, never `disabled`.
 *
 * Both used to be rendered only while there was somewhere to scroll, so pressing
 * "Scroll right" until the end removed the very button that had focus, and
 * focus fell to <body> – a screen reader lost its place, and nothing on screen
 * showed where the keyboard was. A `disabled` button would do the same:
 * browsers blur it. So an arrow with nowhere to go is
 * `aria-disabled`, ignores its clicks, leaves the tab order, and lets the
 * pointer through to the card beneath – but keeps focus if it has it, and stays
 * visible while it does.
 */
function ScrollButton({
  direction,
  enabled,
  onClick,
}: {
  direction: "left" | "right";
  enabled: boolean;
  onClick: () => void;
}) {
  const Icon = direction === "left" ? ChevronLeft : ChevronRight;
  const t = useT();

  return (
    <button
      type="button"
      onClick={enabled ? onClick : undefined}
      className={cn(
        SCROLL_BUTTON_CLASS,
        enabled
          ? "hover:bg-white/[0.14] active:scale-90"
          : "pointer-events-none cursor-default opacity-35",
      )}
      aria-label={
        direction === "left"
          ? t("Scroll left", "Posunout doleva")
          : t("Scroll right", "Posunout doprava")
      }
      aria-disabled={!enabled}
      tabIndex={enabled ? undefined : -1}
    >
      <Icon className="size-5" aria-hidden="true" />
    </button>
  );
}

// Generate a storage key for scroll position
function getScrollStorageKey(id: string): string {
  return `carousel-scroll-${id}`;
}

export function MediaCarousel({
  title,
  subtitle,
  items,
  loading = false,
  className,
  onCardClick,
  id,
  headingLevel = 2,
  renderItem,
}: MediaCarouselProps) {
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const throttledUpdateRef = useRef<((event: Event) => void) | null>(null);
  const carouselId = id || title.toLowerCase().replace(/\s+/g, "-");
  const hasItems = items.length > 0;

  const updateButtonVisibility = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const { scrollLeft, scrollWidth, clientWidth } = container;
    setCanScrollLeft(scrollLeft > 0);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 1);
  }, []);

  // Save scroll position to sessionStorage
  const saveScrollPosition = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container || !carouselId) return;

    try {
      sessionStorage.setItem(
        getScrollStorageKey(carouselId),
        String(container.scrollLeft),
      );
    } catch {
      // sessionStorage might not be available
    }
  }, [carouselId]);

  // Restore scroll position from sessionStorage
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (loading || !hasItems || !container || !carouselId) return;

    let frame: number | null = null;

    try {
      const savedPosition = sessionStorage.getItem(
        getScrollStorageKey(carouselId),
      );
      if (savedPosition) {
        const scrollLeft = parseInt(savedPosition, 10);
        if (!isNaN(scrollLeft)) {
          // Use requestAnimationFrame to ensure the container is fully rendered
          frame = requestAnimationFrame(() => {
            container.scrollLeft = scrollLeft;
            updateButtonVisibility();
          });
        }
      }
    } catch {
      // sessionStorage might not be available
    }

    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [carouselId, hasItems, loading, updateButtonVisibility]);

  // Overflow changes without scrolling too: on the first paint, when titles
  // arrive, and when the row or its responsive cards change width.
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (loading || !container) return;

    let frame: number | null = null;
    const scheduleMeasurement = () => {
      if (frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        updateButtonVisibility();
      });
    };

    scheduleMeasurement();
    const observer = typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(scheduleMeasurement);
    observer?.observe(container);
    // Also covers responsive card widths and browsers without ResizeObserver.
    window.addEventListener("resize", scheduleMeasurement);

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", scheduleMeasurement);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [items, loading, updateButtonVisibility]);

  useEffect(() => {
    const updateAndSave = () => {
      updateButtonVisibility();
      saveScrollPosition();
    };

    const throttled = throttle(updateAndSave, 100);
    throttledUpdateRef.current = throttled;

    // A scroll that ends as the carousel unmounts leaves a trailing call
    // scheduled against a container that is no longer on the page.
    return () => {
      throttled.cancel();
      if (throttledUpdateRef.current === throttled) {
        throttledUpdateRef.current = null;
      }
    };
  }, [updateButtonVisibility, saveScrollPosition]);

  // A page of the row at a time, less a card's width so the last card on
  // screen is the first one on the next page and the eye keeps its place.
  const pageWidth = (container: HTMLDivElement) =>
    Math.max(container.clientWidth - 200, 200);

  const scrollLeft = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    container.scrollBy({ left: -pageWidth(container), behavior: "smooth" });
  }, []);

  const scrollRight = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    container.scrollBy({ left: pageWidth(container), behavior: "smooth" });
  }, []);

  if (loading) {
    return (
      <div className={className}>
        <CarouselHeader
          title={title}
          subtitle={subtitle}
          headingLevel={headingLevel}
        />
        <div className="flex gap-4 overflow-hidden" aria-hidden="true">
          {Array.from({ length: 8 }).map((_, i) => (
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

  if (!items.length) {
    return null;
  }

  return (
    <div className={cn("relative", className)}>
      <CarouselHeader
        title={title}
        subtitle={subtitle}
        headingLevel={headingLevel}
      >
        <ScrollButton
          direction="left"
          enabled={canScrollLeft}
          onClick={scrollLeft}
        />
        <ScrollButton
          direction="right"
          enabled={canScrollRight}
          onClick={scrollRight}
        />
      </CarouselHeader>

      <div className="relative">
        {/* Carousel container. Bleeds out to the page's edge, so a row reads
            as continuing past the screen; snaps a card to the start. */}
        <div
          ref={scrollContainerRef}
          className="-mx-4 -my-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 py-3 scrollbar-hide sm:-mx-6 sm:scroll-px-6 sm:gap-4 sm:px-6 lg:-mx-10 lg:scroll-px-10 lg:px-10"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
          onScroll={(e) => throttledUpdateRef.current?.(e.nativeEvent)}
        >
          {items.map((item) => {
            const key = `${item.id}-${item.media_type}`;
            const card = (
              <MemoizedMediaCard
                item={item}
                size="medium"
                onCardClick={onCardClick}
              />
            );

            return (
              <div key={key} className="shrink-0 snap-start">
                {renderItem ? renderItem(item, card) : card}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
