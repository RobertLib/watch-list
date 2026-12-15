// Types and pure logic only, kept apart from the TMDB reads in
// `release-calendar-data.ts`. The split outlived its original reason – it was
// there so a Client Component could import these types without pulling in a
// `server-only` module – and is worth keeping for the one it has now: this half
// is a set of pure functions over dates, and its tests need no network at all.
import { isCalendarDate, shiftDate } from "./dates";
import type { MediaType } from "@/types/tmdb";
import { t, type Locale } from "@/i18n/locale";

/** A title the visitor is following, reduced to what the calendar needs. */
export interface CalendarSeed {
  id: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  /** What the client last stored, used to bound historical release lookups. */
  releaseDate: string | null;
}

export type MovieReleaseSource = "regional-theatrical" | "primary";

export interface CalendarEvent {
  /** Stable across refetches, so React keeps the same node. */
  key: string;
  id: number;
  mediaType: MediaType;
  slug: string;
  title: string;
  posterPath: string | null;
  /** Plain `YYYY-MM-DD`, as TMDB reports it. */
  date: string;
  /** Only regional theatrical dates establish a cinema release in this region. */
  movieReleaseSource: MovieReleaseSource | null;
  seasonNumber: number | null;
  episodeNumber: number | null;
  episodeName: string | null;
  stillPath: string | null;
  /**
   * The last of several episodes released together on `date`, as a streaming
   * service drops a whole season at once. Absent for a single episode.
   */
  lastEpisodeNumber?: number | null;
}

/** A followed film or returning show with no release date announced yet. */
export interface AwaitedTitle {
  id: number;
  /** Missing only in older TV-only results. */
  mediaType?: MediaType;
  slug: string;
  title: string;
  posterPath: string | null;
  /** TMDB's wording, e.g. "Returning Series" or "In Production". */
  status: string;
}

/**
 * TMDB's status for a title, for a reader.
 *
 * TMDB answers with the same English phrase whatever language it was asked in,
 * so the Czech wording lives here. A status it adds later is shown as TMDB
 * wrote it rather than hidden.
 */
const TITLE_STATUS_CS: Record<string, string> = {
  "Returning Series": "Bude pokračovat",
  "In Production": "Ve výrobě",
  "Post Production": "V postprodukci",
  Planned: "Plánováno",
  Rumored: "Zatím jen spekulace",
  Pilot: "Pilotní díl",
  Ended: "Ukončeno",
  Canceled: "Zrušeno",
  Released: "Vydáno",
};

export function formatTitleStatus(status: string, locale: Locale = "en"): string {
  return locale === "cs" ? (TITLE_STATUS_CS[status] ?? status) : status;
}

/** The original TV-only name remains available to callers. */
export type AwaitedShow = Omit<AwaitedTitle, "mediaType"> & { mediaType?: "tv" };

export interface ReleaseCalendar {
  events: CalendarEvent[];
  awaiting: AwaitedTitle[];
  /**
   * The visitor's calendar day, as the window was computed against it.
   *
   * Carried on the result rather than read again where the events are grouped,
   * so that a load which straddles midnight still buckets every event against
   * one day instead of splitting them either side of it.
   */
  today: string;
  /**
   * How many titles were actually looked up, out of how many were due one.
   *
   * Each look-up is one TMDB read and the number is capped per media type, so
   * on a long list the two differ – and a calendar built from part of the list
   * must not present itself as the whole of it. Confirmed removed titles count
   * as checked; a failed look-up is recorded separately in `failedKeys`.
   */
  checked: number;
  eligible: number;
  /** Retryable lookup failures, excluding titles TMDB confirmed were removed. */
  failedKeys?: string[];
}

// Each seed costs one TMDB read, so the payload is bounded. Both caps are per
// media type, which keeps a watchlist of 90 films from crowding out the shows.
const MAX_SHOWS = 30;
const MAX_MOVIES = 40;
const MAX_TITLE_LENGTH = 200;
// A film whose stored date is this far past is never going to become upcoming,
// so it is dropped before it costs a request. The window rather than "today"
// because a release can slip backwards in TMDB after being pushed.
const RELEASED_GRACE_DAYS = 45;

/**
 * The payload comes out of browser storage, which is hand-editable and outlives
 * the shape that wrote it, so the seeds are rebuilt from the fields we
 * understand and bounded rather than trusted as parsed.
 */
export function sanitizeCalendarSeeds(input: unknown): CalendarSeed[] {
  if (!Array.isArray(input)) return [];

  const seen = new Set<string>();
  const seeds: CalendarSeed[] = [];

  for (const entry of input) {
    if (!entry || typeof entry !== "object") continue;

    const { id, mediaType, title, posterPath, releaseDate } = entry as Record<
      string,
      unknown
    >;

    if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) continue;
    if (mediaType !== "movie" && mediaType !== "tv") continue;

    const key = `${mediaType}-${id}`;
    if (seen.has(key)) continue;
    seen.add(key);

    seeds.push({
      id,
      mediaType,
      title: typeof title === "string" ? title.slice(0, MAX_TITLE_LENGTH) : "",
      posterPath: typeof posterPath === "string" ? posterPath : null,
      releaseDate: isDateOnly(releaseDate) ? releaseDate : null,
    });
  }

  return seeds;
}

/**
 * TMDB reports dates as plain `YYYY-MM-DD`, and empty strings for "unknown".
 *
 * The shape is not enough. Nothing guarantees that TMDB, or a date read back out
 * of storage, names a day that exists, and a shape-only check passed
 * "2026-02-30" straight into the release calendar – where it became
 * `DTSTART;VALUE=DATE:20260230` in the `.ics` export, a line calendar apps
 * reject. A day that does not exist is treated like an unknown one.
 */
export function isDateOnly(value: unknown): value is string {
  return typeof value === "string" && isCalendarDate(value);
}

export interface CalendarCandidates {
  shows: CalendarSeed[];
  movies: CalendarSeed[];
  /**
   * How many seeds were worth a read before the caps applied. Reported rather
   * than silently sliced away, so the page can say when the list was longer
   * than what it checked.
   */
  eligible: number;
}

/**
 * Which seeds are worth a TMDB read.
 *
 * Every followed show is. Historical lookups can skip films with long-past
 * stored dates; the regional calendar cannot, because a primary release date
 * says nothing about whether the film is still awaiting its local premiere.
 */
export function selectCalendarCandidates(
  seeds: CalendarSeed[],
  today: string,
  { includeReleasedMovies = false }: { includeReleasedMovies?: boolean } = {},
): CalendarCandidates {
  const cutoff = shiftDate(today, -RELEASED_GRACE_DAYS);

  const eligibleShows = seeds.filter((seed) => seed.mediaType === "tv");

  const eligibleMovies = seeds.filter(
    (seed) =>
      seed.mediaType === "movie" &&
      // A missing date usually means "announced, no date yet", which is
      // exactly the case worth checking.
      (includeReleasedMovies || seed.releaseDate === null || seed.releaseDate >= cutoff),
  );

  if (includeReleasedMovies) {
    // Known upcoming and undated films lead the bounded lookup. Older stored
    // dates remain eligible for a delayed local premiere without crowding out
    // the films already known to be on the horizon.
    const priority = (seed: CalendarSeed) =>
      seed.releaseDate === null || seed.releaseDate >= today
        ? 0
        : seed.releaseDate >= cutoff ? 1 : 2;
    eligibleMovies.sort((a, b) => priority(a) - priority(b));
  }

  return {
    shows: eligibleShows.slice(0, MAX_SHOWS),
    movies: eligibleMovies.slice(0, MAX_MOVIES),
    eligible: eligibleShows.length + eligibleMovies.length,
  };
}

export type CalendarBucketId = "today" | "this-week" | "this-month" | "later";

export interface CalendarBucket {
  id: CalendarBucketId;
  label: string;
  events: CalendarEvent[];
}

/**
 * Group events into the horizons people actually plan around. Empty buckets are
 * dropped so a calendar holding one distant release does not render three empty
 * headings above it.
 */
export function groupCalendarEvents(
  events: CalendarEvent[],
  today: string,
  locale: Locale = "en",
): CalendarBucket[] {
  // Nothing to place, or no reference date to place it against. The second case
  // is the calendar page's first render, before its request has come back: this
  // runs in a `useMemo` that React evaluates whether or not the result is used,
  // and `shiftDate` on an empty string throws – which took the whole page to the
  // error boundary rather than showing a spinner.
  if (events.length === 0 || !isDateOnly(today)) return [];

  const weekEnd = shiftDate(today, 7);
  const monthEnd = shiftDate(today, 30);

  const buckets: CalendarBucket[] = [
    { id: "today", label: t(locale, "Today", "Dnes"), events: [] },
    { id: "this-week", label: t(locale, "Next 7 days", "Příštích 7 dní"), events: [] },
    { id: "this-month", label: t(locale, "Next 30 days", "Příštích 30 dní"), events: [] },
    { id: "later", label: t(locale, "Further ahead", "Později"), events: [] },
  ];

  const byId = (id: CalendarBucketId) =>
    buckets.find((bucket) => bucket.id === id)!;

  for (const event of events) {
    if (event.date <= today) byId("today").events.push(event);
    else if (event.date <= weekEnd) byId("this-week").events.push(event);
    else if (event.date <= monthEnd) byId("this-month").events.push(event);
    else byId("later").events.push(event);
  }

  return buckets.filter((bucket) => bucket.events.length > 0);
}
