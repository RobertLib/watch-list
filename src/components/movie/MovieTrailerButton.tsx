"use client";

import { Play } from "lucide-react";
import { VideoOverlay } from "@/components/VideoOverlay";
import { useVideoOverlay } from "@/hooks/useVideoOverlay";
import { useT } from "@/i18n/LocaleProvider";
import { Video } from "@/types/tmdb";

interface MovieTrailerButtonProps {
  trailer?: Video;
}

// Handed the trailer rather than the film's id: the page already has `videos`
// appended to its details, so the overlay opens on the known key instead of
// asking TMDB for the same list again – see `showVideo`.
export function MovieTrailerButton({ trailer }: MovieTrailerButtonProps) {
  const { isOpen, video, isLoading, showVideo, closeVideo } = useVideoOverlay();
  const t = useT();

  if (!trailer) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => showVideo(trailer)}
        className="btn btn-light btn-lg pl-5"
        aria-label={t("Play movie trailer", "Přehrát trailer filmu")}
      >
        <Play className="size-5 fill-current" aria-hidden="true" />
        {t("Play Trailer", "Přehrát trailer")}
      </button>

      <VideoOverlay
        isOpen={isOpen}
        video={video}
        isLoading={isLoading}
        onClose={closeVideo}
      />
    </>
  );
}
