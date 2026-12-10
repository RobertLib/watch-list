"use client";

import { useRef, useState } from "react";
import { Check, Eye } from "lucide-react";
import { cn } from "@/lib/utils";
import { useWatched } from "@/contexts/WatchedContext";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { useProfileGuard } from "@/hooks/useProfileGuard";
import { toast } from "@/components/Toast";
import { storageRefusedMessage } from "@/lib/media-list";
import { setTitleWatched } from "@/lib/watched-actions";
import { MediaItem, MediaType } from "@/types/tmdb";
import { useLocale, useT } from "@/i18n/LocaleProvider";

interface DetailPageWatchedButtonProps {
  id: number;
  title: string;
  posterPath: string | null;
  releaseDate: string;
  voteAverage: number;
  mediaType: MediaType;
}

export function DetailPageWatchedButton({
  id,
  title,
  posterPath,
  releaseDate,
  voteAverage,
  mediaType,
}: DetailPageWatchedButtonProps) {
  const { isWatched, refreshWatched, profileId } = useWatched();
  const { refreshWatchlist, profileId: watchlistProfileId } = useWatchlist();
  const { checkProfile } = useProfileGuard();
  const locale = useLocale();
  const t = useT();
  const [isSaving, setIsSaving] = useState(false);
  const saving = useRef(false);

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

  const watched = isWatched(id, mediaType);

  const handleClick = async () => {
    if (saving.current || !checkProfile(profileId)) return;
    if (!watched && watchlistProfileId !== profileId) {
      toast.showToast(
        t(
          "Your active profile changed. Review the current title and try again.",
          "Aktivní profil se mezitím změnil. Zkontrolujte titul a zkuste to znovu.",
        ),
        "info",
      );
      return;
    }
    saving.current = true;
    setIsSaving(true);
    try {
      const result = await setTitleWatched(profileId, mediaItem, watched);
      // Refresh outside the write scope: the active owner may have changed
      // while the complete action was waiting behind a restore or deletion.
      refreshWatched();
      refreshWatchlist();
      if (result.status === "profile-unavailable") {
        toast.showToast(
          t(
            "The profile for this action was deleted. Review the current title and try again.",
            "Profil, ke kterému akce patřila, byl smazán. Zkontrolujte titul a zkuste to znovu.",
          ),
          "info",
        );
      } else if (result.status === "changed") {
        toast.showToast(
          t(
            "Your watched list changed. Review the current title and try again.",
            "Seznam zhlédnutých se mezitím změnil. Zkontrolujte titul a zkuste to znovu.",
          ),
          "info",
        );
      } else if (result.status === "failed") {
        toast.showToast(storageRefusedMessage(locale), "error");
      } else if (result.status === "watchlist-failed") {
        toast.showToast(
          t(
            `Marked "${title}" as watched, but your browser would not remove it from your watchlist`,
            `Přidáno mezi zhlédnuté: „${title}“. Ze seznamu to ale prohlížeč odebrat nedokázal`,
          ),
          "error",
        );
      } else if (result.status === "ok") {
        toast.showToast(
          watched
            ? t(
                `Removed "${title}" from watched`,
                `Odebráno ze zhlédnutých: „${title}“`,
              )
            : result.removedFromWatchlist
              ? t(
                  `Marked "${title}" as watched and removed it from your watchlist`,
                  `Přidáno mezi zhlédnuté a odebráno ze seznamu: „${title}“`,
                )
              : t(
                  `Marked "${title}" as watched`,
                  `Přidáno mezi zhlédnuté: „${title}“`,
                ),
          "success",
        );
      }
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  };

  return (
    <button
      onClick={handleClick}
      // Not native `disabled`: browsers blur a disabled button, so marking
      // a title from the keyboard dropped focus. `handleClick` refuses a
      // repeat while the first is saving.
      aria-disabled={isSaving}
      aria-busy={isSaving}
      className={cn(
        "btn btn-lg aria-disabled:cursor-wait",
        watched
          ? "bg-success-soft text-success ring-1 ring-inset ring-success/35 backdrop-blur-md hover:bg-success/20"
          : "btn-secondary",
      )}
    >
      {watched ? (
        <Check className="size-5" strokeWidth={2.5} aria-hidden="true" />
      ) : (
        <Eye className="size-5" aria-hidden="true" />
      )}
      {/* The label changes with the state, so the state is not also an
          `aria-pressed` – together they announced "Watched, pressed" and
          "Mark as watched, not pressed", a toggle whose name flips too.
          Spoken, the watched state also says what pressing it does; the
          visible word still leads the name, so "click Watched" works for
          someone using voice control. */}
      {watched ? (
        <>
          {t("Watched", "Zhlédnuto")}
          <span className="sr-only">
            {t(", mark as not watched", ", označit jako nezhlédnuté")}
          </span>
        </>
      ) : (
        t("Mark as watched", "Označit jako zhlédnuté")
      )}
    </button>
  );
}
