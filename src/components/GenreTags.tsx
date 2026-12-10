"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useGenres } from "@/contexts/GenresContext";
import { Genre } from "@/types/tmdb";
import { cn } from "@/lib/utils";
import { genreName } from "@/lib/genre-catalog";
import { useLocale } from "@/i18n/LocaleProvider";

interface GenreTagsProps {
  // Can accept either genre_ids or complete genres
  genreIds?: number[];
  genres?: Genre[];
  mediaType?: "movie" | "tv";
  maxTags?: number;
  className?: string;
  variant?: "card" | "detail";
}

export function GenreTags({
  genreIds,
  genres,
  mediaType,
  maxTags = 3,
  className,
  variant = "detail",
}: GenreTagsProps) {
  const { movieGenres, tvGenres } = useGenres();
  const locale = useLocale();
  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const displayGenres = useMemo(() => {
    // If we have genres directly, use them
    if (genres && genres.length > 0) {
      return genres.slice(0, maxTags);
    }

    // Otherwise use genreIds with context
    if (genreIds && genreIds.length > 0 && mediaType) {
      if (!isClient) return [];

      const allGenres = mediaType === "movie" ? movieGenres : tvGenres;
      return allGenres
        .filter((genre) => genreIds.includes(genre.id))
        .slice(0, maxTags);
    }

    return [];
  }, [
    genres,
    genreIds,
    mediaType,
    maxTags,
    movieGenres,
    tvGenres,
    isClient,
  ]);

  // A list that already arrived remains useful while the other type retries.
  // Missing lists simply produce no tags; hydration still matches the export.
  if ((genreIds && !isClient) || displayGenres.length === 0) {
    return null;
  }

  const baseClasses = "flex flex-wrap";
  const variantClasses = {
    card: "gap-1",
    detail: "gap-2",
  };

  const tagClasses = {
    card: "tag bg-white/12 text-fg backdrop-blur-sm",
    detail:
      "inline-flex h-8 items-center rounded-full bg-white/[0.08] px-3.5 text-sm font-medium text-fg ring-1 ring-inset ring-white/12 backdrop-blur-md",
  };

  return (
    <div className={cn(baseClasses, variantClasses[variant], className)}>
      {displayGenres.map((genre) => (
        <span key={genre.id} className={tagClasses[variant]}>
          {/* By id, whichever language the list arrived in: the same genre
              then carries the same label on a card and on the detail page. */}
          {genreName(genre, locale)}
        </span>
      ))}
    </div>
  );
}
