"use client";

import {
  createProfileStoreSnapshot,
  isProfileStoreEvent,
  publishProfileStorageChange,
  writeProfileStore,
} from "./profile-storage";
import { mediaItemKey } from "./utils";
import { isCalendarDate } from "./dates";
import type { MediaType } from "@/types/tmdb";

/**
 * What the viewer writes down about a title for themselves: a note, who
 * recommended it, the days they watched it again, and – for a series – that
 * it is on hold.
 *
 * Kept apart from the watchlist and the watched list, like the ratings: those
 * two have stored shapes the backup format rebuilds field by field, and a note
 * outlives either list – it is still there after the title leaves the
 * watchlist, and is written before it reaches the watched list.
 */

export const TITLE_JOURNAL_STORAGE_KEY = "title-journal";

export const MAX_NOTE_LENGTH = 2000;
export const MAX_RECOMMENDED_BY_LENGTH = 60;
/** More than anyone rewatches anything; a bound on a hand-edited store. */
export const MAX_REWATCHES = 100;

export interface JournalEntry {
  note: string;
  /** A name, a podcast, an article – free text. */
  recommendedBy: string;
  /** Days watched again after the first time, `YYYY-MM-DD`, newest first. */
  rewatches: string[];
  /** A series put aside: out of Continue Watching until picked up again. */
  onHold: boolean;
  updatedAt: string;
}

/** Keyed by `${mediaType}-${id}`. */
export type TitleJournal = Record<string, JournalEntry>;

export type JournalChange = Partial<Omit<JournalEntry, "updatedAt">>;

const EMPTY: TitleJournal = {};

export const EMPTY_ENTRY: JournalEntry = {
  note: "",
  recommendedBy: "",
  rewatches: [],
  onHold: false,
  updatedAt: "",
};

/** A real calendar day: `Date.parse` would take "2026-02-30" as March 2nd. */
function isDay(value: unknown): value is string {
  return typeof value === "string" && isCalendarDate(value);
}

/**
 * Text as a person typed it, less what no person types: control characters
 * and the direction overrides that make a name read backwards. Line breaks
 * stay in a note.
 */
function cleanText(value: unknown, max: number, multiline: boolean): string {
  if (typeof value !== "string") return "";
  const controls = multiline
    ? /[\u0000-\u0009\u000B-\u001F\u007F‪-‮⁦-⁩]/g
    : /[\u0000-\u001F\u007F‪-‮⁦-⁩]/g;
  const cleaned = value.replace(controls, multiline ? "" : " ").replace(/\r\n?/g, "\n");
  return (multiline ? cleaned.replace(/\n{3,}/g, "\n\n") : cleaned.replace(/\s+/g, " "))
    .trim()
    .slice(0, max);
}

function isEmpty(entry: JournalEntry): boolean {
  return !entry.note && !entry.recommendedBy && entry.rewatches.length === 0 && !entry.onHold;
}

export function sanitizeJournalEntry(input: unknown): JournalEntry | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;

  const { note, recommendedBy, rewatches, onHold, updatedAt } = input as Record<string, unknown>;
  const entry: JournalEntry = {
    note: cleanText(note, MAX_NOTE_LENGTH, true),
    recommendedBy: cleanText(recommendedBy, MAX_RECOMMENDED_BY_LENGTH, false),
    rewatches: Array.isArray(rewatches)
      ? [...new Set(rewatches.filter(isDay))].sort().reverse().slice(0, MAX_REWATCHES)
      : [],
    onHold: onHold === true,
    updatedAt: typeof updatedAt === "string" && !Number.isNaN(Date.parse(updatedAt)) ? updatedAt : "",
  };

  return isEmpty(entry) ? null : entry;
}

/** Each entry repaired or dropped on its own, like the ratings. */
export function sanitizeTitleJournal(input: unknown): TitleJournal {
  if (!input || typeof input !== "object" || Array.isArray(input)) return EMPTY;

  const result: TitleJournal = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (!/^(movie|tv)-\d+$/.test(key)) continue;
    const entry = sanitizeJournalEntry(value);
    if (entry) result[key] = entry;
  }
  return result;
}

export function journalEntryFor(journal: TitleJournal, id: number, mediaType: MediaType): JournalEntry {
  return journal[mediaItemKey(id, mediaType)] ?? EMPTY_ENTRY;
}

/**
 * Returns a new journal with the change applied – the caller's copy is React
 * state. An entry left with nothing in it is removed rather than kept empty.
 */
export function updateJournal(
  journal: TitleJournal,
  id: number,
  mediaType: MediaType,
  change: JournalChange,
  now: string = new Date().toISOString(),
): TitleJournal {
  const key = mediaItemKey(id, mediaType);
  const entry = sanitizeJournalEntry({ ...journalEntryFor(journal, id, mediaType), ...change, updatedAt: now });
  const next = { ...journal };

  if (entry) next[key] = entry;
  else delete next[key];

  return next;
}

// ── Storage, exposed as an external store ────────────────────────────────────

const listeners = new Set<() => void>();

export function notifyTitleJournalChanged(): void {
  publishProfileStorageChange(() => { for (const listener of listeners) listener(); });
}

export function subscribeToTitleJournal(onChange: () => void): () => void {
  listeners.add(onChange);

  const onStorage = (event: StorageEvent) => {
    if (!isProfileStoreEvent(event.key, TITLE_JOURNAL_STORAGE_KEY)) return;
    onChange();
  };

  window.addEventListener("storage", onStorage);

  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export const getTitleJournalSnapshot = createProfileStoreSnapshot<TitleJournal>(
  TITLE_JOURNAL_STORAGE_KEY,
  EMPTY,
  (raw) => {
    try {
      return sanitizeTitleJournal(JSON.parse(raw));
    } catch (error) {
      console.error("Error parsing the diary from storage:", error);
      return EMPTY;
    }
  },
);

/** The prerendered HTML has no storage, so nothing is written down as far as it knows. */
export function getServerTitleJournalSnapshot(): TitleJournal {
  return EMPTY;
}

/** False when the browser refused the write – out of quota, or storing nothing. */
export function saveTitleJournal(journal: TitleJournal): boolean {
  if (typeof window === "undefined") return false;

  let stored = false;

  try {
    writeProfileStore(TITLE_JOURNAL_STORAGE_KEY, JSON.stringify(journal));
    stored = true;
  } catch (error) {
    console.error("Error saving the diary to storage:", error);
  }

  // Announced even when refused: subscribers read back what is really stored.
  notifyTitleJournalChanged();

  return stored;
}
