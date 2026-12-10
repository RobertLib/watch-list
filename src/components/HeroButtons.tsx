"use client";

import Link from "@/i18n/Link";
import { Play, Info } from "lucide-react";
import { MediaItem } from "@/types/tmdb";
import { VideoOverlay } from "./VideoOverlay";
import { WatchlistButton } from "./WatchlistButton";
import { useVideoOverlay } from "@/hooks/useVideoOverlay";
import { createSlug } from "@/lib/utils";
import { mediaHref } from "@/lib/routes";
import { useT } from "@/i18n/LocaleProvider";

interface HeroButtonsProps {
  featuredItem: MediaItem;
}

/** `btn-lg` from `sm` up; the default button height below that. */
const PHONE_SIZE = "max-sm:h-11 max-sm:px-[1.125rem] max-sm:text-[0.9375rem]";

export function HeroButtons({ featuredItem }: HeroButtonsProps) {
  const { isOpen, video, isLoading, openVideo, closeVideo } = useVideoOverlay();
  const t = useT();

  // Get the correct title for both movies and TV shows
  const title =
    featuredItem.title ||
    ("name" in featuredItem
      ? (featuredItem as { name: string }).name
      : t("Unknown Title", "Neznámý titul"));

  const handlePlayClick = async () => {
    const mediaType = featuredItem.media_type === "movie" ? "movie" : "tv";
    await openVideo(featuredItem.id, mediaType);
  };

  // A link, not a button that pushed the route: it goes somewhere, so it has an
  // address – one that opens in a new tab, shows on hover and is in the
  // prerendered page for a crawler to follow into the title.
  const detailHref = mediaHref(
    featuredItem.media_type,
    createSlug(title, featuredItem.id),
  );

  return (
    <>
      {/* Action Buttons */}
      {/* A step smaller on phones, so the three fit one row in both languages. */}
      <div className="mt-8 flex flex-wrap items-center gap-2.5 sm:gap-3">
        <button
          onClick={handlePlayClick}
          disabled={isLoading}
          className={`btn btn-light btn-lg ${PHONE_SIZE}`}
          aria-label={`${t("Play trailer for", "Přehrát trailer:")} ${title}`}
          aria-busy={isLoading}
        >
          <Play className="size-[18px] fill-current" aria-hidden="true" />
          {isLoading ? t("Loading...", "Načítání…") : t("Play", "Přehrát")}
        </button>

        <Link
          href={detailHref}
          prefetch={false}
          className={`btn btn-secondary btn-lg ${PHONE_SIZE}`}
          aria-label={`${t(
            "View more information about",
            "Více informací o titulu",
          )} ${title}`}
        >
          <Info className="size-[18px]" aria-hidden="true" />
          {t("More Info", "Více informací")}
        </Link>

        <WatchlistButton item={featuredItem} variant="large" className="max-sm:size-11" />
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
