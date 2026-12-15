"use client";

import type { MediaType } from "@/types/tmdb";
import { withProfileRosterLock } from "./profile-roster-lock";
import { isProfileStorageOwnerAvailable, withProfileStorage } from "./profile-storage";
import { clearRating, getRatingFor, getRatingsSnapshot, saveRatings } from "./ratings";
import { getWatched, removeFromWatched } from "./watched";
import { getWatchlist, removeFromWatchlistUnderLock } from "./watchlist";

/**
 * Back on `/rate`, as one locked edit of the stores, like the actions in
 * `watched-actions.ts`.
 *
 * An answer is taken back only while storage still holds what it wrote. The
 * page's list of answers is a memory of the past, and storage can have moved
 * on since – the title rated again on its own page, a backup restored, another
 * tab's edit. "changed" means exactly that: nothing was written, and the page
 * forgets the answer instead of undoing someone's newer word.
 */
export type QuickRateUndoResult =
  | "undone"
  | "changed"
  | "failed"
  /** The score is gone, but the watched mark it brought could not be taken off. */
  | "watched-failed"
  | "profile-unavailable";

export function undoQuickRating(
  profileId: string,
  id: number,
  mediaType: MediaType,
  value: number,
  /** Whether the title was watched before the score: then the mark is not the score's to take. */
  wasWatched: boolean,
): Promise<QuickRateUndoResult> {
  return withProfileRosterLock<QuickRateUndoResult>(() => withProfileStorage(profileId, () => {
    if (!isProfileStorageOwnerAvailable(profileId)) return "profile-unavailable";
    try {
      // Every store read strictly before anything is written, so a corrupted
      // one cannot leave the undo half done.
      const ratings = getRatingsSnapshot({ strict: true });
      const watched = getWatched({ strict: true }).some((entry) => entry.id === id && entry.mediaType === mediaType);
      if (getRatingFor(ratings, id, mediaType) !== value) return "changed";
      if (!saveRatings(clearRating(ratings, id, mediaType))) return "failed";
      if (!wasWatched && watched && removeFromWatched(id, mediaType) !== "ok") return "watched-failed";
      return "undone";
    } catch (error) {
      console.error("Error reading the stores before taking a score back:", error);
      return "failed";
    }
  }), "failed");
}

export function undoQuickQueue(profileId: string, id: number, mediaType: MediaType): Promise<QuickRateUndoResult> {
  return withProfileRosterLock<QuickRateUndoResult>(() => withProfileStorage(profileId, () => {
    if (!isProfileStorageOwnerAvailable(profileId)) return "profile-unavailable";
    try {
      const queued = getWatchlist({ strict: true }).some((entry) => entry.id === id && entry.mediaType === mediaType);
      // Off the watchlist already – watched, rated or removed since: leave it.
      if (!queued) return "changed";
      return removeFromWatchlistUnderLock(id, mediaType) === "ok" ? "undone" : "failed";
    } catch (error) {
      console.error("Error reading the watchlist before taking it back:", error);
      return "failed";
    }
  }), "failed");
}
