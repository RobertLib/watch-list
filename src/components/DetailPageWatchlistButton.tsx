"use client";

import { useSyncExternalStore } from "react";
import { WatchlistButton } from "@/components/WatchlistButton";
import { cn } from "@/lib/utils";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { MediaItem } from "@/types/tmdb";
import { useT } from "@/i18n/LocaleProvider";

interface DetailPageWatchlistButtonProps {
  id: number;
  title: string;
  posterPath: string | null;
  releaseDate: string;
  voteAverage: number;
  mediaType: "movie" | "tv";
}

export function DetailPageWatchlistButton({
  id,
  title,
  posterPath,
  releaseDate,
  voteAverage,
  mediaType,
}: DetailPageWatchlistButtonProps) {
  const { isInWatchlist } = useWatchlist();
  const t = useT();
  // Prevent hydration mismatch by not showing state-dependent content on server
  const isMounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const mediaItem: MediaItem = {
    id,
    title,
    poster_path: posterPath,
    backdrop_path: null,
    overview: "",
    release_date: releaseDate,
    vote_average: voteAverage,
    vote_count: 0,
    genre_ids: [],
    media_type: mediaType,
  };

  const inWatchlist = isMounted ? isInWatchlist(id, mediaType) : false;

  return (
    // One pill: the shared watchlist button is its icon, and the label is a
    // `<label>` around both, so a click anywhere on the pill – the words
    // included – reaches that button as a click of its own. The button keeps
    // its own name and its handler; the wrapper only draws the pill, and the
    // focus ring the button would have drawn round its icon alone.
    <label
      className={cn(
        "btn btn-lg cursor-pointer has-[[aria-busy=true]]:cursor-wait",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent",
        inWatchlist ? "btn-secondary" : "btn-primary",
      )}
    >
      <WatchlistButton
        item={mediaItem}
        variant="large"
        // The shared button draws a round tile of its own; here it is only the
        // icon inside the pill, so that tile is switched off.
        className={cn(
          "size-5! bg-transparent! shadow-none! ring-0! backdrop-blur-none! focus-visible:outline-none",
          inWatchlist ? "text-accent!" : "text-current!",
        )}
      />
      <span>
        {isMounted
          ? inWatchlist
            ? t("Remove from Watchlist", "Odebrat ze seznamu")
            : t("Add to Watchlist", "Přidat na seznam")
          : t("Watchlist", "Seznam")}
      </span>
    </label>
  );
}
