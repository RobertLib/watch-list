import { t, type Locale } from "@/i18n/locale";
import { shiftDate } from "./dates";
import { movieRelease } from "./movie-release-date";
import { isDateOnly, type CalendarEvent } from "./release-calendar";
import { localizeHref, SITE_URL } from "./routes";
import { createSlug } from "./utils";
import type { MovieDetails, SeasonDetails, TVShow, TVShowDetails } from "@/types/tmdb";

/**
 * Public calendars a calendar app can subscribe to.
 *
 * The site has no server, so a feed cannot be made for one person's list – that
 * is what the release calendar's download is for. These are the same for every
 * visitor of a language: static `.ics` files the daily build writes again
 * (`app/(en)/calendar/<kind>.ics`), which a subscribed calendar app fetches on
 * its own schedule and so keeps up with without anyone doing anything.
 */
export type CalendarFeedKind = "cinema" | "episodes";

export const CALENDAR_FEED_KINDS: readonly CalendarFeedKind[] = ["cinema", "episodes"];

// How far each feed looks ahead. A cinema date is announced months out; a
// series' episodes rarely more than a few weeks before they air.
export const CINEMA_FEED_DAYS_AHEAD = 90;
export const EPISODE_FEED_DAYS_AHEAD = 45;
// And behind: a subscribed calendar mirrors the feed, so an event that leaves
// the file leaves the calendar too. Two weeks keeps last week's premiere there.
export const FEED_DAYS_BEHIND = 14;

/** How many of each a feed holds, most popular first. */
export const CINEMA_FEED_SIZE = 60;
export const EPISODE_FEED_SHOWS = 30;

// A series with more air days than this in the window is a daily programme –
// a soap, a talk show, the news – whatever genre TMDB gave it, and would bury
// everything else in a calendar.
const MAX_AIR_DAYS_PER_SHOW = 20;

/**
 * Whether a series airs most days. Its genre does not always say: a daily
 * YouTube show turned up in the feed as a comedy (December 2026). A weekly
 * series is a week between episodes, a daily one a day or two; the median gap
 * tells them apart where a count would not, since TMDB lists only a few of a
 * daily show's coming episodes.
 */
export function isDailyProgramme(days: string[]): boolean {
  if (days.length < 5) return false;
  const sorted = [...days].sort();
  const gaps = sorted.slice(1).map((day, index) =>
    (Date.parse(`${day}T00:00:00Z`) - Date.parse(`${sorted[index]}T00:00:00Z`)) / 86_400_000,
  ).sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length / 2)] <= 2;
}

// News, kids, reality, soap and talk: weekly at best, daily at worst, and not
// what anyone means by "new episodes".
const SKIPPED_TV_GENRES = new Set([10762, 10763, 10764, 10766, 10767]);

export function calendarFeedPath(kind: CalendarFeedKind, locale: Locale): string {
  return localizeHref(`/calendar/${kind}.ics`, locale);
}

export function calendarFeedUrl(kind: CalendarFeedKind, locale: Locale): string {
  return `${SITE_URL}${calendarFeedPath(kind, locale)}`;
}

/**
 * The same address for a calendar app: `webcal:` is what makes Apple Calendar,
 * Outlook and Thunderbird offer to subscribe instead of downloading a file.
 */
export function webcalUrl(url: string): string {
  return url.replace(/^https?:\/\//, "webcal://");
}

/** Google Calendar's "add by URL", already filled in. */
export function googleCalendarUrl(url: string): string {
  return `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcalUrl(url))}`;
}

export function calendarFeedName(kind: CalendarFeedKind, locale: Locale): string {
  return kind === "cinema"
    ? t(locale, "WatchList: in cinemas", "WatchList – premiéry v kinech")
    : t(locale, "WatchList: new episodes", "WatchList – nové díly seriálů");
}

export function calendarFeedDescription(kind: CalendarFeedKind, locale: Locale): string {
  return kind === "cinema"
    ? t(
        locale,
        "Films opening in US cinemas over the next three months, from watch-list.me.",
        "Filmy, které jdou do českých kin v příštích třech měsících. Z watch-list.me.",
      )
    : t(
        locale,
        "New episodes and seasons of the most popular series on streaming services, six weeks ahead, from watch-list.me.",
        "Nové díly a série nejpopulárnějších seriálů na streamovacích službách, šest týdnů dopředu. Z watch-list.me.",
      );
}

export interface FeedWindow {
  from: string;
  to: string;
}

export function calendarFeedWindow(kind: CalendarFeedKind, today: string): FeedWindow {
  return {
    from: shiftDate(today, -FEED_DAYS_BEHIND),
    to: shiftDate(today, kind === "cinema" ? CINEMA_FEED_DAYS_AHEAD : EPISODE_FEED_DAYS_AHEAD),
  };
}

function inWindow(date: string | null | undefined, window: FeedWindow): date is string {
  return isDateOnly(date) && date >= window.from && date <= window.to;
}

/**
 * Films whose cinema release in `region` falls in the window, in date order.
 *
 * Only a regional theatrical date counts. A film with no date for the region
 * may be opening anywhere, and a cinema calendar that lists it is wrong; and a
 * film whose first wide release here was years ago is back for a re-screening,
 * which is not a premiere.
 */
export function cinemaFeedEvents(
  films: MovieDetails[],
  region: string,
  window: FeedWindow,
  locale: Locale,
): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  const seen = new Set<number>();
  for (const film of films) {
    if (seen.has(film.id)) continue;
    seen.add(film.id);
    const release = movieRelease(film, region);
    if (release?.source !== "regional-theatrical" || !inWindow(release.date, window)) continue;
    const title = film.title || film.original_title;
    if (!title) continue;
    events.push({
      // Distinct from the personal calendar's `movie-<id>`, and per language,
      // so a calendar app holding both never merges two events into one.
      key: `cinema-${locale}-movie-${film.id}`,
      id: film.id,
      mediaType: "movie",
      slug: createSlug(title, film.id),
      title,
      posterPath: null,
      date: release.date,
      movieReleaseSource: release.source,
      seasonNumber: null,
      episodeNumber: null,
      episodeName: null,
      stillPath: null,
    });
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

/** Whether a series from the discover listing belongs in the episode feed. */
export function isFeedShow(show: Pick<TVShow, "genre_ids">): boolean {
  return !(show.genre_ids ?? []).some((genre) => SKIPPED_TV_GENRES.has(genre));
}

/**
 * The seasons worth reading for a series: the one that last aired and the one
 * airing next. Usually the same season; two around a season break.
 */
export function feedSeasons(show: Pick<TVShowDetails, "last_episode_to_air" | "next_episode_to_air">): number[] {
  const seasons = [show.last_episode_to_air, show.next_episode_to_air]
    .map((episode) => episode?.season_number)
    .filter((season): season is number => Number.isInteger(season) && (season as number) > 0);
  return [...new Set(seasons)];
}

// The names TMDB makes up for an episode nobody has named in that language –
// "Episode 7", "7. epizoda" – say nothing the S01E07 beside them does not.
const PLACEHOLDER_EPISODE_NAME = /^(?:(?:episode|epizoda|díl)\s*\d+|\d+\.\s*(?:epizoda|díl))$/i;

function realEpisodeName(name: string | null | undefined): string | null {
  const trimmed = (name ?? "").trim();
  return trimmed && !PLACEHOLDER_EPISODE_NAME.test(trimmed) ? trimmed : null;
}

export interface FeedShow {
  details: TVShowDetails;
  seasons: SeasonDetails[];
}

/**
 * One event per series and air day, in date order.
 *
 * Episodes that come out together – a streaming service's whole season – are
 * one event with a range, not eight on top of each other; a single episode
 * keeps its name.
 */
export function episodeFeedEvents(
  shows: FeedShow[],
  window: FeedWindow,
  locale: Locale,
): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  const seenShows = new Set<number>();

  for (const { details, seasons } of shows) {
    if (seenShows.has(details.id)) continue;
    seenShows.add(details.id);
    const title = details.name || details.original_name;
    if (!title) continue;

    const byDay = new Map<string, Array<{ season: number; episode: number; name: string }>>();
    for (const season of seasons) {
      for (const episode of season.episodes ?? []) {
        if (!inWindow(episode.air_date, window)) continue;
        if (!Number.isInteger(episode.season_number) || !Number.isInteger(episode.episode_number)) continue;
        const day = byDay.get(episode.air_date) ?? [];
        day.push({ season: episode.season_number, episode: episode.episode_number, name: episode.name });
        byDay.set(episode.air_date, day);
      }
    }
    if (byDay.size === 0 || byDay.size > MAX_AIR_DAYS_PER_SHOW || isDailyProgramme([...byDay.keys()])) continue;

    const slug = createSlug(title, details.id);
    for (const [date, episodes] of byDay) {
      episodes.sort((a, b) => a.season - b.season || a.episode - b.episode);
      const first = episodes[0];
      const last = episodes[episodes.length - 1];
      const single = episodes.length === 1;
      events.push({
        key: `episodes-${locale}-tv-${details.id}-${first.season}-${first.episode}`,
        id: details.id,
        mediaType: "tv",
        slug,
        title,
        posterPath: null,
        date,
        movieReleaseSource: null,
        seasonNumber: first.season,
        episodeNumber: first.episode,
        episodeName: single ? realEpisodeName(first.name) : null,
        stillPath: null,
        lastEpisodeNumber: !single && last.season === first.season ? last.episode : null,
      });
    }
  }

  return events.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}
