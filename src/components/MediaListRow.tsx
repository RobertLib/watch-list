"use client";

import React from "react";
import Image from "next/image";
import Link from "@/i18n/Link";
import { Play } from "lucide-react";
import { StarIcon } from "@/components/icons";
import { MediaItem } from "@/types/tmdb";
import { getImageUrl } from "@/lib/tmdb-image";
import { GenreTags } from "./GenreTags";
import { VideoOverlay } from "./VideoOverlay";
import { WatchlistButton } from "./WatchlistButton";
import { WatchedButton } from "./WatchedButton";
import { useWatched } from "@/contexts/WatchedContext";
import { useVideoOverlay } from "@/hooks/useVideoOverlay";
import { cn, createSlug } from "@/lib/utils";
import { releaseYear } from "@/lib/dates";
import { mediaHref } from "@/lib/routes";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatVoteAverage } from "./MediaCard";

interface MediaListRowProps {
  item: MediaItem;
  className?: string;
}

/**
 * The list counterpart of MediaCard: the same title as a wide row, where the
 * metadata is read straight off the page instead of waiting behind a hover
 * overlay. Streaming availability is left to the card and the detail page –
 * every row is on screen at once, so lazy-loading it per row would fire a
 * request for the whole listing while scrolling.
 */
export function MediaListRow({ item, className }: MediaListRowProps) {
  const { isOpen, video, isLoading, openVideo, closeVideo } = useVideoOverlay();
  const { isWatched } = useWatched();
  const locale = useLocale();
  const t = useT();

  // The thumbnail is 64–80px wide, so w185 covers a 2x screen; the full w500
  // poster this used to fetch is seven times the pixels, once per row.
  const imageUrl = getImageUrl(item.poster_path, "w185");
  const year = releaseYear(item.release_date);
  const watched = isWatched(item.id, item.media_type);
  const rating = formatVoteAverage(item.vote_average, locale);
  const detailUrl = mediaHref(item.media_type, createSlug(item.title, item.id));

  const handlePlayClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await openVideo(item.id, item.media_type);
  };

  return (
    <>
      {/* The buttons sit beside the link, not inside it – a button inside an
          anchor is invalid HTML and hides the controls from a screen reader
          walking the link. The row reserves their footprint with a spacer so
          the text wraps exactly where it did when they were in the flow, and
          the hover tint lives on this wrapper (`group`) so that pointing at a
          button still counts as pointing at the row. */}
      <div className={cn("group relative", className)}>
        <Link
          href={detailUrl}
          prefetch={false}
          className="block rounded-2xl"
          aria-label={`${t("View details for", "Podrobnosti:")} ${item.title}${
            year ? ` (${year})` : ""
          }${watched ? t(" – watched", " – zhlédnuto") : ""}`}
        >
          <article className="panel flex items-center gap-4 rounded-2xl p-3 transition-colors duration-200 group-hover:border-line-strong group-hover:bg-surface-2 sm:gap-5 sm:p-4">
            <div
              className={cn(
                "relative aspect-[2/3] w-16 shrink-0 overflow-hidden rounded-lg bg-surface-2 shadow-[var(--shadow-card)] sm:w-20",
                // Marks a title as already seen, with the ring the card's
                // poster wears
                watched ? "ring-2 ring-success/70" : "ring-1 ring-white/[0.06]",
              )}
            >
              <Image
                src={imageUrl}
                alt={`${t("Poster for", "Plakát:")} ${item.title}`}
                fill
                className="object-cover"
                sizes="80px"
              />
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="line-clamp-1 text-[0.9375rem] font-semibold leading-snug text-fg transition-colors group-hover:text-accent sm:text-base">
                {item.title}
              </h3>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.8125rem] text-fg-subtle">
                <span className="tag">
                  {item.media_type === "tv"
                    ? t("TV show", "Seriál")
                    : t("Movie", "Film")}
                </span>

                {year && <span className="tabular">{year}</span>}

                <span
                  className="flex items-center gap-1 font-semibold text-fg-muted"
                  role="img"
                  aria-label={t(
                    `Rating: ${rating} out of 10 stars`,
                    `Hodnocení: ${rating} z 10 hvězdiček`,
                  )}
                >
                  <StarIcon
                    className="size-3.5 fill-accent text-accent"
                    aria-hidden="true"
                  />
                  <span className="tabular">{rating}</span>
                </span>
              </div>

              {/* Genres are for the wider rows; on a phone the row stays a
                  compact title line. Hidden on a wrapper, as `GenreTags` owns
                  the `display` of its own element. */}
              <div className="hidden sm:block">
                <GenreTags
                  genreIds={item.genre_ids}
                  mediaType={item.media_type}
                  maxTags={3}
                  variant="card"
                  className="mt-2.5"
                />
              </div>

              {/* Hiding happens on the wrapper: `line-clamp` owns the `display`
                  of the paragraph itself. */}
              {item.overview && (
                <div className="hidden sm:block">
                  <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-fg-muted line-clamp-2">
                    {item.overview}
                  </p>
                </div>
              )}

              {/* On a phone the three buttons below sit in a row under the
                  title: this is their 40px of height. */}
              <div className="mt-3 h-10 sm:hidden" aria-hidden="true" />
            </div>

            {/* The footprint of the three buttons below from `sm` up, where
                they sit in a row beside the text: three 40px buttons and two
                8px gaps. */}
            <div
              className="hidden h-10 w-34 shrink-0 sm:block"
              aria-hidden="true"
            />
          </article>
        </Link>

        {/* Under the title on a phone, lined up with the text; beside it,
            centred on the row, from `sm` up. */}
        <div className="absolute bottom-[0.8125rem] left-[5.8125rem] flex items-center gap-2 sm:bottom-auto sm:left-auto sm:right-[1.0625rem] sm:top-1/2 sm:-translate-y-1/2">
          <button
            type="button"
            onClick={handlePlayClick}
            disabled={isLoading}
            className="btn btn-icon h-10 bg-canvas/55 text-fg ring-1 ring-inset ring-white/15 backdrop-blur-md hover:bg-canvas/80 hover:ring-white/30"
            aria-label={`${t("Play trailer for", "Přehrát trailer:")} ${item.title}`}
            title={t("Play trailer", "Přehrát trailer")}
          >
            <Play className="size-4 fill-current" aria-hidden="true" />
          </button>

          <WatchlistButton item={item} />
          <WatchedButton item={item} />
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

// Keep updated metadata visible even when the title's id stays the same.
export const MemoizedMediaListRow = React.memo(MediaListRow);
