"use client";

import React, { useState, useCallback, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "@/i18n/Link";
import { PlayIcon, StarIcon } from "@/components/icons";
import { MediaItem, WatchProvider } from "@/types/tmdb";
import { getImageUrl } from "@/lib/tmdb-image";
import { WatchProviders } from "./WatchProviders";
import { getTitleProviders } from "@/lib/title-providers";
import { GenreTags } from "./GenreTags";
import { VideoOverlay } from "./VideoOverlay";
import { WatchlistButton } from "./WatchlistButton";
import { WatchedButton } from "./WatchedButton";
import { useWatched } from "@/contexts/WatchedContext";
import { useIsInWatchlist } from "@/contexts/WatchlistContext";
import { useVideoOverlay } from "@/hooks/useVideoOverlay";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useSettings } from "@/hooks/useSettings";
import { cn, createSlug } from "@/lib/utils";
import { isPlainPrimaryClick } from "@/lib/plain-click";
import { releaseYear } from "@/lib/dates";
import { mediaHref } from "@/lib/routes";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatNumber } from "@/i18n/format";
import type { Locale } from "@/i18n/locale";

/**
 * TMDB's average vote with one decimal, in the page's language: "7.3" in
 * English, "7,3" in Czech. `undefined` stays `undefined`, as `toFixed` on a
 * missing vote used to leave the badge empty rather than print "NaN".
 */
export function formatVoteAverage(
  vote: number | undefined,
  locale: Locale,
): string | undefined {
  if (typeof vote !== "number") return undefined;
  return formatNumber(vote, locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

/** What the card and the hero call a title: a film or a series. */
export function mediaTypeLabel(
  mediaType: MediaItem["media_type"],
  t: (en: string, cs: string) => string,
): string {
  return mediaType === "movie" ? t("Movie", "Film") : t("Series", "Seriál");
}

interface MediaCardProps {
  item: MediaItem;
  size?: "small" | "medium" | "large";
  /** Fill a grid track while preserving the poster ratio. */
  fluid?: boolean;
  showOverlay?: boolean;
  className?: string;
  providers?: WatchProvider[];
  loadingProviders?: boolean;
  forceShowOverlay?: boolean;
  onCardClick?: () => void;
}

/** What the lazy lookup answered, and for which title and region. */
interface FetchedProviders {
  key: string;
  providers: WatchProvider[];
}

export function MediaCard({
  item,
  size = "medium",
  fluid = false,
  showOverlay = true,
  className,
  providers: providedProviders,
  loadingProviders: providedLoadingState = false,
  forceShowOverlay = false,
  onCardClick,
}: MediaCardProps) {
  const { isOpen, video, isLoading, openVideo, closeVideo } = useVideoOverlay();
  const { isWatched } = useWatched();
  const [isHovered, setIsHovered] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  const posterLinkRef = useRef<HTMLAnchorElement>(null);
  const providerRetryRef = useRef<HTMLButtonElement>(null);
  // One subscription for the whole page. Each card used to run its own resize
  // listener and throttle to arrive at the same boolean.
  const isMobile = useIsMobile();
  const { region } = useSettings();
  const locale = useLocale();
  const t = useT();

  // Lazily loaded watch providers.
  //
  // Derived from the props on every render rather than copied into state once:
  // the copy read `providers` and `loadingProviders` on mount and never again,
  // so a parent that handed the list in a render later – or flipped its loading
  // flag off – was silently ignored. What the card fetched for itself is the
  // only part that needs state, keyed by title and region so a settings change
  // cannot keep the previous country's platforms on screen.
  const providersKey = `${item.media_type}-${item.id}-${region}`;
  const handedIn = item.providers ?? providedProviders;
  const [fetched, setFetched] = useState<FetchedProviders | null>(null);
  // Which title's lookup is in flight, rather than a bare boolean: a request the
  // effect below abandons – because the parent handed the list in after all, or
  // the card was re-used for another title – never reaches its `finally`, and a
  // boolean set on the way in would stay true for the life of the card.
  const [fetchingKey, setFetchingKey] = useState<string | null>(null);
  const [providerFailureKey, setProviderFailureKey] = useState<string | null>(null);
  const [providerAttempt, setProviderAttempt] = useState(0);

  const fetchedForThisItem = fetched?.key === providersKey ? fetched : null;
  const hasLoadedProviders =
    handedIn !== undefined || fetchedForThisItem !== null;
  const providers = handedIn ?? fetchedForThisItem?.providers ?? [];
  const loadingProviders =
    providedLoadingState || (!hasLoadedProviders && fetchingKey === providersKey);
  const providersFailed = !hasLoadedProviders && providerFailureKey === providersKey;

  useEffect(() => {
    if (!providersFailed) return;

    const retry = () => setProviderAttempt((attempt) => attempt + 1);
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [providersFailed]);

  // Medium and large cards are 160px wide and up, so a 2x screen needs w500 at
  // least. A small one stays under about 170px, which w342 covers at 2x for
  // half the pixels.
  const imageUrl = getImageUrl(
    item.poster_path,
    size === "small" ? "w342" : "w500",
  );
  const year = releaseYear(item.release_date);
  const watched = isWatched(item.id, item.media_type);
  const saved = useIsInWatchlist(item.id, item.media_type);
  const rating = formatVoteAverage(item.vote_average, locale);

  // Get title based on media type - handle both movies and TV shows
  const title =
    item.title ||
    ("name" in item
      ? (item as { name: string }).name
      : t("Unknown Title", "Neznámý titul"));

  // Create slug URL from title and ID
  const slug = createSlug(title, item.id);
  const detailUrl = mediaHref(item.media_type, slug);

  // Widths only: the poster keeps its 2:3 ratio and the caption sits below.
  const sizeClasses = {
    small: "w-28 sm:w-32",
    medium: "w-[9.5rem] sm:w-44 lg:w-48",
    large: "w-52 sm:w-64",
  };

  const handlePlayClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const mediaType = item.media_type === "movie" ? "movie" : "tv";
    await openVideo(item.id, mediaType);
  };

  const handleCardClick = useCallback(
    (e: React.MouseEvent) => {
      // Cmd/Ctrl/Shift-click opens the title in a new tab or window and leaves
      // this page as it is – no `onCardClick`, which in the search overlay
      // throws away the query and its results, the very thing someone opening
      // results in background tabs comes back to.
      if (!isPlainPrimaryClick(e)) return;

      // A tap goes straight to the title, on a phone as on a desktop. The
      // card's quick actions stay on the poster, and the details the hover
      // layer previews are all on the page the tap leads to.
      if (onCardClick) {
        onCardClick();
      }
    },
    [onCardClick],
  );

  // Lazy load watch providers when the card is hovered, focused or opened.
  useEffect(() => {
    // Only fetch if we haven't loaded providers yet and the overlay is visible
    const shouldFetchProviders =
      showOverlay &&
      !hasLoadedProviders &&
      ((!isMobile && (isHovered || hasFocus)) || forceShowOverlay);

    if (!shouldFetchProviders) return;

    let isCancelled = false;

    const fetchProviders = async () => {
      // Loading replaces the Retry control. Keep keyboard focus on this card
      // before removing it, including a reconnect while Retry has focus.
      if (providerRetryRef.current === document.activeElement) {
        posterLinkRef.current?.focus();
      }
      setFetchingKey(providersKey);
      setProviderFailureKey(null);
      try {
        const { streaming } = await getTitleProviders(
          item.id,
          item.media_type,
        );

        if (!isCancelled) {
          setFetched({ key: providersKey, providers: streaming });
        }
      } catch (error) {
        console.error("Error fetching watch providers:", error);
        if (!isCancelled) {
          // A failed lookup is still unknown. Keep it eligible for a new hover,
          // focus, explicit retry or reconnect, without retrying on every render.
          setProviderFailureKey(providersKey);
        }
      } finally {
        if (!isCancelled) {
          setFetchingKey(null);
        }
      }
    };

    fetchProviders();

    return () => {
      isCancelled = true;
    };
  }, [
    isHovered,
    hasFocus,
    isMobile,
    showOverlay,
    forceShowOverlay,
    hasLoadedProviders,
    item.id,
    item.media_type,
    providersKey,
    providerAttempt,
  ]);

  // Determine if overlay should be shown
  // A touch screen has no hover to reveal it with, so there it is left out
  // unless a page forces it open.
  const shouldShowOverlay = showOverlay && (forceShowOverlay || !isMobile);

  // Determine if overlay is actually visible (for focus management)
  const isOverlayVisible =
    forceShowOverlay || (!isMobile && (isHovered || hasFocus));

  const isSmall = size === "small";

  return (
    <>
      {/* The link and the controls are *siblings*. A button inside an anchor is
          invalid HTML – browsers repair it inconsistently, and a screen reader
          walking the link never discovers the play, save and seen buttons that
          used to sit in it. So the poster is the link, and everything clickable
          lives in a layer positioned over it. That layer passes clicks through
          (`pointer-events-none`) everywhere except the buttons themselves, so a
          tap on the title text still reaches the link underneath, exactly as it
          did when the text was inside it.

          Hover state lives on this wrapper rather than on the poster so that
          moving the mouse from the poster onto a button – a sibling, no longer a
          descendant – does not count as leaving the card. */}
      <div
        className={cn(
          "group relative",
          fluid ? "w-full min-w-0" : sizeClasses[size],
          className,
        )}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocus={() => setHasFocus(true)}
        onBlur={(event) => {
          // The player temporarily takes focus outside this wrapper. Keep its
          // opener available so closing the dialog can restore focus to it.
          if (!isOpen && !event.currentTarget.contains(event.relatedTarget)) {
            setHasFocus(false);
          }
        }}
      >
        <Link
          ref={posterLinkRef}
          href={detailUrl}
          prefetch={false}
          onClick={handleCardClick}
          className="group/link block rounded-xl focus-visible:outline-none"
          aria-label={`${t("View details for", "Podrobnosti:")} ${title}${
            year ? ` (${year})` : ""
          }${watched ? t(" – watched", " – zhlédnuto") : ""}`}
        >
          {/* The card's classes (`.card-*`) live in globals.css: a page
              holds dozens of cards, and the export has a size budget. */}
          <article
            className="card-poster"
            // Rings a title already seen without hiding the poster
            data-seen={watched || undefined}
          >
            <Image
              src={imageUrl}
              alt={`${t("Poster for", "Plakát:")} ${title}`}
              fill
              className="poster-zoom"
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            />

            {/* Rating badge */}
            {rating && item.vote_average ? (
              <div
                className="glass card-badge"
                role="img"
                aria-label={t(
                  `Rating: ${rating} out of 10 stars`,
                  `Hodnocení: ${rating} z 10 hvězdiček`,
                )}
              >
                <StarIcon className="size-3 fill-accent text-accent" />
                <span className="tabular">{rating}</span>
              </div>
            ) : null}
          </article>

          {/* Caption: what the poster is, readable without hovering. */}
          <div className={cn("px-0.5", isSmall ? "mt-2" : "mt-3")}>
            <p
              className={cn(
                "card-title",
                isSmall ? "text-[0.8125rem]" : "text-[0.9375rem]",
              )}
            >
              {title}
            </p>
            <p
              className={cn(
                "card-meta",
                isSmall ? "text-[0.6875rem]" : "text-[0.8125rem]",
              )}
            >
              {year && <span className="tabular">{year}</span>}
              {year && <span aria-hidden="true">·</span>}
              <span>{mediaTypeLabel(item.media_type, t)}</span>
            </p>
          </div>
        </Link>

        {/* Controls layer – see the note on the wrapper. Covers the poster
            only, rounded and clipped like it so the wash follows its corners. */}
        <div className="card-layer">
          {shouldShowOverlay && (
            <div
              className={cn(
                "card-wash",
                isOverlayVisible
                  ? "opacity-100"
                  : "opacity-0 group-hover:opacity-100",
              )}
              inert={!isOverlayVisible ? true : undefined}
            >
              <div className="space-y-2.5">
                <GenreTags
                  genreIds={item.genre_ids}
                  mediaType={item.media_type}
                  maxTags={2}
                  variant="card"
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePlayClick}
                    disabled={isLoading}
                    className="card-play"
                    aria-label={`${t("Play trailer for", "Přehrát trailer:")} ${title}`}
                  >
                    <PlayIcon className="size-3.5 fill-current" />
                    {t("Trailer", "Trailer")}
                  </button>
                  {item.vote_average ? (
                    <span className="flex items-center gap-1 text-xs font-semibold text-fg-muted">
                      <StarIcon className="size-3 fill-accent text-accent" />
                      <span className="tabular">{rating}</span>
                    </span>
                  ) : null}
                </div>

                {providersFailed && !loadingProviders ? (
                  <div className="text-xs text-fg-muted" role="status">
                    {t("Could not load platforms.", "Služby se nepodařilo načíst.")}{" "}
                    <button
                      ref={providerRetryRef}
                      type="button"
                      onClick={() => setProviderAttempt((attempt) => attempt + 1)}
                      className="pointer-events-auto rounded text-left font-semibold text-accent hover:text-accent-strong"
                      aria-label={`${t(
                        "Retry streaming availability for",
                        "Znovu načíst dostupnost na streamovacích službách:",
                      )} ${title}`}
                    >
                      <span className="underline underline-offset-2">{t("Retry", "Zkusit znovu")}</span>
                    </button>
                  </div>
                ) : (
                  <WatchProviders
                    providers={providers}
                    loading={loadingProviders}
                  />
                )}
              </div>
            </div>
          )}

          {/* Watchlist and watched buttons. On show unless the screen can
              hover: `.card-quick` in globals.css hides them only under
              `(hover: hover)`, until the card is hovered or focused. Tied to
              `isMobile` they were hidden on every touch screen 768px or
              wider – a tablet, a phone on its side – where no hover ever
              brought them back, yet a tap on the corner still saved the
              title. `data-pinned` keeps them up once they say something
              (saved, seen) or the details are open. */}
          <div
            className="card-quick"
            data-pinned={saved || watched || isOverlayVisible || undefined}
          >
            <WatchlistButton item={item} variant="compact" />
            <WatchedButton item={item} variant="compact" />
          </div>
        </div>
      </div>

      <VideoOverlay
        isOpen={isOpen}
        video={video}
        isLoading={isLoading}
        onClose={closeVideo}
      />
    </>
  );
}

// Compare every prop: metadata, provider contents and click callbacks can change
// while the title's id stays the same.
export const MemoizedMediaCard = React.memo(MediaCard);
