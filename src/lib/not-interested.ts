"use client";

import {
  createProfileStoreSnapshot,
  isProfileStoreEvent,
  publishProfileStorageChange,
  writeProfileStore,
} from "./profile-storage";
import { mediaItemKey } from "./utils";
import type { MediaType } from "@/types/tmdb";

/**
 * Titles the viewer told the recommendations to stop suggesting.
 *
 * A recommendation that is not wanted would otherwise come back every visit:
 * it is on neither list, so nothing marks it as dealt with. Each entry keeps
 * the title and poster it was hidden with, so the profile page can list what
 * was hidden – and give it back – without asking TMDB about every one.
 */

export const NOT_INTERESTED_STORAGE_KEY = "not-interested";

/**
 * Oldest first out. A list this long is years of "not for me", and the
 * recommender already skips the titles a profile has saved or seen.
 */
export const MAX_NOT_INTERESTED = 500;

const MAX_TITLE_LENGTH = 200;

const TMDB_POSTER = /^(?:\/|tmdb:)[A-Za-z0-9_-]+\.(?:jpe?g|png|svg|webp)$/i;

export interface HiddenTitle {
  id: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  /** ISO time, or "" when a hand-edited entry carried none. */
  hiddenAt: string;
}

/** Newest first. */
export type NotInterested = HiddenTitle[];

const EMPTY: NotInterested = [];

/** Each entry repaired or dropped on its own; duplicates keep the first. */
export function sanitizeNotInterested(input: unknown): NotInterested {
  if (!Array.isArray(input)) return EMPTY;

  const seen = new Set<string>();
  const result: NotInterested = [];

  for (const entry of input) {
    if (result.length >= MAX_NOT_INTERESTED) break;
    if (!entry || typeof entry !== "object") continue;

    const { id, mediaType, title, posterPath, hiddenAt } = entry as Record<string, unknown>;
    if (!Number.isSafeInteger(id) || (id as number) <= 0) continue;
    if (mediaType !== "movie" && mediaType !== "tv") continue;

    const key = mediaItemKey(id as number, mediaType);
    if (seen.has(key)) continue;
    seen.add(key);

    result.push({
      id: id as number,
      mediaType,
      title: typeof title === "string" ? title.slice(0, MAX_TITLE_LENGTH) : "",
      // A TMDB poster, never a URL of somebody else's choosing: TMDB's own
      // `/<file>`, or the `tmdb:<file>` a build-time snapshot writes it as
      // (`snapshotImagePaths`), which a title read from a prerendered page
      // carries – like the other stores, which keep either; `getImageUrl`
      // sizes both.
      posterPath:
        typeof posterPath === "string" && TMDB_POSTER.test(posterPath)
          ? posterPath
          : null,
      hiddenAt:
        typeof hiddenAt === "string" && !Number.isNaN(Date.parse(hiddenAt)) ? hiddenAt : "",
    });
  }

  return result;
}

export function isNotInterested(list: NotInterested, id: number, mediaType: MediaType): boolean {
  return list.some((entry) => entry.id === id && entry.mediaType === mediaType);
}

/** Returns a new list with the title at the front – the caller's copy is React state. */
export function addNotInterested(
  list: NotInterested,
  title: Omit<HiddenTitle, "hiddenAt">,
  now: string = new Date().toISOString(),
): NotInterested {
  const rest = removeNotInterested(list, title.id, title.mediaType);
  return sanitizeNotInterested([{ ...title, hiddenAt: now }, ...rest]);
}

export function removeNotInterested(
  list: NotInterested,
  id: number,
  mediaType: MediaType,
): NotInterested {
  return list.filter((entry) => !(entry.id === id && entry.mediaType === mediaType));
}

// ── Storage, exposed as an external store ────────────────────────────────────
//
// Read with `useSyncExternalStore`, like the ratings: a title hidden on the
// home page is gone from the profile page's list too, in this tab and others.

const listeners = new Set<() => void>();

export function notifyNotInterestedChanged(): void {
  publishProfileStorageChange(() => { for (const listener of listeners) listener(); });
}

export function subscribeToNotInterested(onChange: () => void): () => void {
  listeners.add(onChange);

  const onStorage = (event: StorageEvent) => {
    if (!isProfileStoreEvent(event.key, NOT_INTERESTED_STORAGE_KEY)) return;
    onChange();
  };

  window.addEventListener("storage", onStorage);

  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export const getNotInterestedSnapshot = createProfileStoreSnapshot<NotInterested>(
  NOT_INTERESTED_STORAGE_KEY,
  EMPTY,
  (raw) => {
    try {
      return sanitizeNotInterested(JSON.parse(raw));
    } catch (error) {
      console.error("Error parsing hidden recommendations from storage:", error);
      return EMPTY;
    }
  },
);

/** The prerendered HTML has no storage, so nothing is hidden as far as it knows. */
export function getServerNotInterestedSnapshot(): NotInterested {
  return EMPTY;
}

/** False when the browser refused the write – out of quota, or storing nothing. */
export function saveNotInterested(list: NotInterested): boolean {
  if (typeof window === "undefined") return false;

  let stored = false;

  try {
    writeProfileStore(NOT_INTERESTED_STORAGE_KEY, JSON.stringify(list));
    stored = true;
  } catch (error) {
    console.error("Error saving hidden recommendations to storage:", error);
  }

  // Announced even when refused: subscribers read back what is really stored.
  notifyNotInterestedChanged();

  return stored;
}
