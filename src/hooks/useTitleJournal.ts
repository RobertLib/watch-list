"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  getServerTitleJournalSnapshot,
  getTitleJournalSnapshot,
  saveTitleJournal,
  subscribeToTitleJournal,
  updateJournal,
  type JournalChange,
  type TitleJournal,
} from "@/lib/title-journal";
import type { MediaType } from "@/types/tmdb";
import { DEFAULT_PROFILE_ID, getActiveProfileId, subscribeProfiles } from "@/lib/profiles";
import { isProfileStorageOwnerAvailable, withProfileStorage } from "@/lib/profile-storage";
import { withProfileRosterLock } from "@/lib/profile-roster-lock";

const getServerProfileId = () => DEFAULT_PROFILE_ID;

/**
 * This profile's diary: notes, who recommended what, rewatches, shows on hold.
 *
 * Every write reads the stored journal again under the shared lock, so another
 * tab's note or a restore is never overwritten by this render's older copy.
 */
export function useTitleJournal(): {
  journal: TitleJournal;
  /** Owner of the journal and of its write callback. */
  profileId: string;
  update: (id: number, mediaType: MediaType, change: JournalChange) => Promise<boolean>;
} {
  const profileId = useSyncExternalStore(subscribeProfiles, getActiveProfileId, getServerProfileId);
  const read = useCallback(() => withProfileStorage(profileId, getTitleJournalSnapshot), [profileId]);
  const journal = useSyncExternalStore(subscribeToTitleJournal, read, getServerTitleJournalSnapshot);

  const update = useCallback(
    (id: number, mediaType: MediaType, change: JournalChange) =>
      withProfileRosterLock(() => withProfileStorage(profileId, () => {
        if (!isProfileStorageOwnerAvailable(profileId)) return false;
        return saveTitleJournal(updateJournal(getTitleJournalSnapshot({ strict: true }), id, mediaType, change));
      }), false),
    [profileId],
  );

  return { journal, profileId, update };
}
