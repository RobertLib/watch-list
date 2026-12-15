"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  addNotInterested,
  getNotInterestedSnapshot,
  getServerNotInterestedSnapshot,
  removeNotInterested,
  saveNotInterested,
  subscribeToNotInterested,
  type HiddenTitle,
  type NotInterested,
} from "@/lib/not-interested";
import type { MediaType } from "@/types/tmdb";
import { DEFAULT_PROFILE_ID, getActiveProfileId, subscribeProfiles } from "@/lib/profiles";
import { isProfileStorageOwnerAvailable, withProfileStorage } from "@/lib/profile-storage";
import { withProfileRosterLock } from "@/lib/profile-roster-lock";

const getServerProfileId = () => DEFAULT_PROFILE_ID;

/**
 * The titles this profile asked the recommendations to stop suggesting.
 *
 * Every write reads the stored list again under the shared lock, so another
 * tab's edit or a restore is never overwritten by this render's older copy.
 */
export function useNotInterested(): {
  hidden: NotInterested;
  /** Owner of the list and of its write callbacks. */
  profileId: string;
  hide: (title: Omit<HiddenTitle, "hiddenAt">) => Promise<boolean>;
  unhide: (id: number, mediaType: MediaType) => Promise<boolean>;
  unhideAll: () => Promise<boolean>;
} {
  const profileId = useSyncExternalStore(subscribeProfiles, getActiveProfileId, getServerProfileId);
  const read = useCallback(() => withProfileStorage(profileId, getNotInterestedSnapshot), [profileId]);
  const hidden = useSyncExternalStore(subscribeToNotInterested, read, getServerNotInterestedSnapshot);

  const edit = useCallback(
    (change: (list: NotInterested) => NotInterested) =>
      withProfileRosterLock(() => withProfileStorage(profileId, () => {
        if (!isProfileStorageOwnerAvailable(profileId)) return false;
        return saveNotInterested(change(getNotInterestedSnapshot({ strict: true })));
      }), false),
    [profileId],
  );

  const hide = useCallback(
    (title: Omit<HiddenTitle, "hiddenAt">) => edit((list) => addNotInterested(list, title)),
    [edit],
  );
  const unhide = useCallback(
    (id: number, mediaType: MediaType) => edit((list) => removeNotInterested(list, id, mediaType)),
    [edit],
  );
  const unhideAll = useCallback(() => edit(() => []), [edit]);

  return { hidden, profileId, hide, unhide, unhideAll };
}
