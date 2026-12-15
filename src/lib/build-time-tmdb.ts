/**
 * TMDB, read once while the site is being built.
 *
 * The pages are still a static export: nothing here runs when a visitor asks for
 * a page. It runs during `next build`, in the Server Components of the routes
 * whose parameters the build can enumerate – genres, genre landings per
 * platform, moods, the best-known titles and people – and of the home page and
 * the `/movies`, `/tv-shows` and `/people` listings, and what it returns is
 * written into their HTML. A crawler
 * then reads real titles and links where it used to read a skeleton, and a
 * visitor sees the listing before a single request leaves their browser; the
 * browser still loads the listing for its own region straight after, and
 * replaces the snapshot with that (see `useAsyncData`'s placeholder).
 *
 * The snapshot is as fresh as the last deployment, which is why the deploy
 * workflow rebuilds on a daily schedule as well as on every push.
 *
 * Imported only by Server Components and metadata routes. The loaders it calls
 * are the same ones the browser uses – `loadGenreListing`, `loadMoodPicks` –
 * which run on the server unchanged: the settings they read fall back to their
 * defaults (region US, every platform) where there is no `localStorage`, and
 * that is exactly the view a first-time visitor gets.
 */

import { AsyncLocalStorage } from "node:async_hooks";
import { cache } from "react";
import { setServerLocaleGetter, type Locale } from "@/i18n/locale";
import {
  loadGenreListing,
  type GenreListingPage,
} from "./genre-listing-data";
import { loadMoodPicks, type MoodPicksPage } from "./mood-data";
import { parseDiscoverFilters } from "./discover-filters";
import {
  findStreamingPlatform,
  landingPlatforms,
  streamingPlatformProviderFilter,
} from "./streaming-landing";
import { tmdbDiscoverApi } from "./tmdb-discover";
import {
  convertMovieToMediaItem,
  convertTVShowToMediaItem,
} from "./media-converters";
import { findMood } from "./moods";
import { findAward } from "./awards";
import {
  awardPage,
  awardTitle,
  awardTitleKeys,
  titleKey,
  type AwardPageData,
  type AwardTitle,
} from "./award-page";
import { HOME_ROWS, loadHomeRow, type HomeRow } from "./home-rows";
import {
  CZECH_STARTERS,
  franchiseKey,
  movieStarter,
  showStarter,
  starterPool,
  type QuickRateTitle,
} from "./quick-rate";
import { ANY_PROVIDERS } from "./watch-provider-settings";
import { PICK_DECK_SIZE, shortOverview, type PickCard, type PickDeckKind } from "./pick-together";
import {
  MOVIE_SECTIONS,
  TV_SECTIONS,
  loadPopularPeople,
  type MovieSectionsSnapshot,
  type TVSectionsSnapshot,
} from "./listing-sections";
import { tmdbApi } from "./tmdb";
import {
  CINEMA_FEED_SIZE,
  EPISODE_FEED_SHOWS,
  calendarFeedUrl,
  calendarFeedWindow,
  cinemaFeedEvents,
  episodeFeedEvents,
  feedCandidateIds,
  feedSeasons,
  isFeedShow,
  publishedFeedIds,
  type CalendarFeedKind,
} from "./calendar-feeds";
import type { CalendarEvent } from "./release-calendar";
import { todayLocal } from "./dates";
import { DEFAULT_REGION_FOR } from "@/i18n/locale";
import { getCachedSeasonRuntimes } from "./tmdb-cache";
import { snapshotImagePaths } from "./tmdb-image";
import { movieLikePage, tvLikePage, type LikePageData } from "./like-titles";
import {
  MOVIE_APPENDED_SECTIONS,
  TV_APPENDED_SECTIONS,
  loadPersonPage,
  movieSnapshot,
  personSnapshot,
  tvSnapshot,
  type PersonPageData,
} from "./title-details";
import type {
  MediaItem,
  MediaType,
  MovieDetails,
  Person,
  SeriesRuntime,
  TVShowDetails,
} from "@/types/tmdb";

/**
 * Whether this build can read TMDB at all.
 *
 * CI builds without the token, on purpose – it lints, typechecks and tests, and
 * needs no secret for that – so every loader below answers `null` there and the
 * pages fall back to what they were before: a shell the browser fills in. The
 * deploy workflow refuses to build without the token, so a deployment always
 * has the snapshots.
 */
export function buildTimeTmdbAvailable(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_TMDB_API_TOKEN);
}

/**
 * How many loads one build worker runs at once.
 *
 * Next renders pages in a worker per CPU, several at a time in each, and a
 * thousand title pages asking TMDB all at once is a wall of 429s: the browser's
 * own limit (`MAX_IN_FLIGHT` in `tmdb-cache.ts`) is per process, and there are
 * as many processes as cores. A few per worker keeps a nine-worker laptop and a
 * three-worker CI runner both well under TMDB's rate.
 */
const LOADS_PER_WORKER = 3;

/**
 * Attempts per load, a second apart and doubling. The transport already
 * retries quickly (`fetch-with-retry.ts`); this is the slower, patient retry a
 * build can afford and a visitor could not, for a rate limit that outlasts it.
 */
const ATTEMPTS = 5;

/**
 * The language of the load running now.
 *
 * Both trees prerender in the same build process, so the language cannot be a
 * module variable: an English page and a Czech one load at once, interleaved
 * at every `await`. Each load runs inside its own store instead, and
 * `currentLocale()` reads it – which is how the TMDB client deep inside a
 * genre listing or a mood's picks asks for Czech (and the Czech region)
 * without a locale threaded through every function between.
 */
const loadLocale = new AsyncLocalStorage<Locale>();
setServerLocaleGetter(() => loadLocale.getStore());

let running = 0;
const queue: (() => void)[] = [];

async function withSlot<T>(task: () => Promise<T>): Promise<T> {
  if (running >= LOADS_PER_WORKER) {
    await new Promise<void>((resolve) => queue.push(resolve));
  }
  running += 1;
  try {
    return await task();
  } finally {
    running -= 1;
    queue.shift()?.();
  }
}

function isNotFound(error: unknown): boolean {
  return error instanceof Error && /TMDB API error: 404\b/.test(error.message);
}

/**
 * Run one build-time load, or fail the build with a message that says which.
 *
 * Failing is deliberate. A deployment that silently lost its snapshots would
 * still build, still pass, and serve skeletons to every crawler until somebody
 * noticed – while a failed build leaves the previous deployment in place, and
 * the next scheduled run tries again.
 */
async function buildTimeLoad<T>(
  what: string,
  load: () => Promise<T>,
  {
    missingIsNull = false,
    locale = "en",
  }: { missingIsNull?: boolean; locale?: Locale } = {},
): Promise<T | null> {
  if (!buildTimeTmdbAvailable()) return null;
  return loadLocale.run(locale, () =>
    runLoad(locale === "en" ? what : `${what} (${locale})`, load, missingIsNull),
  );
}

async function runLoad<T>(
  what: string,
  load: () => Promise<T>,
  missingIsNull: boolean,
): Promise<T | null> {

  let lastError: unknown;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    if (attempt > 0) {
      // Jittered, so workers that were refused together do not return together.
      const delay = 1000 * 2 ** (attempt - 1) * (0.75 + Math.random() / 2);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
    try {
      // Serialised into the page for the browser: no bare image paths there
      // (see `snapshotImagePaths`).
      return snapshotImagePaths(await withSlot(load));
    } catch (error) {
      lastError = error;
      // A 404 is an answer, and asking again will not change it.
      if (isNotFound(error)) {
        // For a title it means the title left TMDB between the prebuild that
        // chose it and this render – rare, and no reason to fail a deployment
        // of twelve hundred others. Its page is built without a snapshot,
        // which makes it the `noindex` shell the browser fills in (and fails
        // to, with "not found"); the next build does not choose it. Anything
        // else that 404s – a listing, a list – is a broken request, and fails
        // the build like any other failure.
        if (missingIsNull) {
          console.warn(`${what} is gone from TMDB (404); building its page without a snapshot.`);
          return null;
        }
        break;
      }
    }
  }

  throw new Error(`Could not load ${what} from TMDB at build time`, {
    cause: lastError,
  });
}

/**
 * Page one of a genre listing, unfiltered – or of its landing for one platform.
 *
 * Wrapped in `cache` because a page's metadata reads it too (a platform landing
 * with too few titles is `noindex`), and the two should cost one request.
 */
export const getGenreSnapshot = cache(
  (
    mediaType: MediaType,
    genreId: number,
    platformSlug?: string,
    locale: Locale = "en",
  ): Promise<GenreListingPage | null> => {
    const platform = platformSlug
      ? findStreamingPlatform(platformSlug, locale)
      : undefined;
    // A platform this tree has no landings for has no page to snapshot – not
    // the genre without it, which is what an absent platform would load.
    if (platformSlug && !platform) return Promise.resolve(null);

    return buildTimeLoad(
      `${mediaType} genre ${genreId}${platform ? ` on ${platform.name}` : ""}`,
      () =>
        loadGenreListing({
          mediaType,
          genreId,
          page: 1,
          platform,
          filters: parseDiscoverFilters(
            new URLSearchParams(),
            mediaType,
            "with_genre",
          ),
        }),
      { locale },
    );
  },
);

/**
 * Page one of a mood's picks – or of its landing for one platform. A half that
 * failed fails the build. Wrapped in `cache` because a landing's metadata reads
 * it too: one with too few titles is `noindex`.
 */
export const getMoodSnapshot = cache(
  (
    slug: string,
    platformSlug?: string,
    locale: Locale = "en",
  ): Promise<MoodPicksPage | null> => {
    const mood = findMood(slug);
    if (!mood) return Promise.resolve(null);
    const platform = platformSlug
      ? findStreamingPlatform(platformSlug, locale)
      : undefined;
    if (platformSlug && !platform) return Promise.resolve(null);

    return buildTimeLoad(
      `mood ${slug}${platform ? ` on ${platform.name}` : ""}`,
      async () => {
        const picks = await loadMoodPicks(mood, 1, platform);
        if (picks.moviesFailed || picks.showsFailed) {
          throw new Error(
            `the ${picks.moviesFailed ? "film" : "series"} half did not load`,
          );
        }
        return picks;
      },
      { locale },
    );
  },
);

/** What a service's hub lists: its most popular films and series right now. */
export interface PlatformHubSnapshot {
  movies: MediaItem[];
  shows: MediaItem[];
  /** Films and series it has in all, in the tree's region. */
  totalResults: number;
}

/**
 * Page one of a service's films and of its series, most popular first, in the
 * tree's region – `/streaming/netflix`. Wrapped in `cache` because the page's
 * metadata reads it too: a hub with too few titles would be `noindex`.
 */
export const getPlatformHubSnapshot = cache(
  (platformSlug: string, locale: Locale = "en"): Promise<PlatformHubSnapshot | null> => {
    const platform = findStreamingPlatform(platformSlug, locale);
    if (!platform) return Promise.resolve(null);
    const filters = {
      watchProviders: streamingPlatformProviderFilter(platform),
      sortBy: "popularity.desc",
      // TMDB's popularity is worldwide traffic, and without a floor the top of
      // Netflix in Czechia was a Tamil film nobody there had rated (December
      // 2026). A hundred votes keeps the week's releases and drops those.
      voteCountGte: 100,
    };
    return buildTimeLoad(
      `what is on ${platform.name}`,
      async () => {
        const [movies, shows] = await Promise.all([
          tmdbDiscoverApi.discoverMovies(1, filters),
          tmdbDiscoverApi.discoverTVShows(1, filters),
        ]);
        return {
          movies: movies.results.map(convertMovieToMediaItem),
          shows: shows.results.map(convertTVShowToMediaItem),
          totalResults: movies.total_results + shows.total_results,
        };
      },
      { locale },
    );
  },
);

/** How many titles of an award's page are asked for at once. */
const AWARD_TITLES_AT_ONCE = 8;

/**
 * An award's winners and latest nominees, each with where it streams in the
 * tree's region (`award-page.ts`) – a request a title, `watch/providers`
 * appended, a few at a time. A title TMDB answers 404 for is left out; any
 * other failure fails the build like the other snapshots. Wrapped in `cache`
 * because the page's metadata and the awards index read it too.
 */
export const getAwardSnapshot = cache(
  (slug: string, locale: Locale = "en"): Promise<AwardPageData | null> => {
    const award = findAward(slug);
    if (!award) return Promise.resolve(null);
    return buildTimeLoad(
      `the ${award.name.en} winners`,
      async () => {
        const titles = new Map<string, AwardTitle>();
        const keys = awardTitleKeys(award);
        for (let i = 0; i < keys.length; i += AWARD_TITLES_AT_ONCE) {
          await Promise.all(
            keys.slice(i, i + AWARD_TITLES_AT_ONCE).map(async ({ mediaType, id }) => {
              try {
                const details =
                  mediaType === "movie"
                    ? await tmdbApi.getMovieDetails(id, "watch/providers")
                    : await tmdbApi.getTVShowDetails(id, "watch/providers");
                titles.set(titleKey(mediaType, id), awardTitle(mediaType, details, locale));
              } catch (error) {
                if (!isNotFound(error)) throw error;
                console.warn(`${mediaType} ${id} of the ${award.name.en} is gone from TMDB (404); leaving it out.`);
              }
            }),
          );
        }
        return awardPage(award, titles);
      },
      { locale },
    );
  },
);

/**
 * The cards of `/rate`: the most-voted films and series, the films of the last
 * few years, and in Czech `CZECH_STARTERS` – dealt into one deck by
 * `starterPool`. Not the visitor's platforms: the question is what they have
 * seen, wherever they saw it.
 */
export const getQuickRateSnapshot = cache(
  (locale: Locale = "en"): Promise<QuickRateTitle[] | null> =>
    buildTimeLoad(
      "the titles to rate",
      async () => {
        const today = new Date();
        const anywhere = { watchProviders: ANY_PROVIDERS, sortBy: "vote_count.desc" };
        // From the start of three years back to half a year ago: out long enough
        // to have been seen, new enough to say something the classics do not.
        const until = new Date(today.getTime() - 182 * 24 * 60 * 60 * 1000);
        const recentFilters = {
          ...anywhere,
          primaryReleaseDateGte: `${today.getUTCFullYear() - 3}-01-01`,
          primaryReleaseDateLte: until.toISOString().slice(0, 10),
        };
        const [movies, recent, shows, local] = await Promise.all([
          Promise.all([1, 2, 3].map((page) => tmdbDiscoverApi.discoverMovies(page, anywhere))),
          tmdbDiscoverApi.discoverMovies(1, recentFilters),
          Promise.all([1, 2].map((page) => tmdbDiscoverApi.discoverTVShows(page, anywhere))),
          locale === "cs" ? loadCzechStarters() : Promise.resolve([]),
        ]);
        return starterPool(
          {
            movies: movies.flatMap((page) => page.results.filter((movie) => movie.poster_path)).map(movieStarter),
            recent: recent.results.filter((movie) => movie.poster_path).map(movieStarter),
            shows: shows.flatMap((page) => page.results.filter((show) => show.poster_path)).map(showStarter),
            local,
          },
          locale,
        );
      },
      { locale },
    ),
);

/**
 * The two decks of `/pick`: what is popular right now on the services of the
 * tree's region, films in one and series in the other, well enough rated to be
 * worth an evening. The deck someone answers travels in their link, so a deck
 * that changes with tomorrow's build changes nothing for a round under way.
 */
/** Animation, Kids, News, Reality, Soap, Talk – TMDB's TV genre ids. */
const PICK_SKIPPED_TV_GENRES = new Set([16, 10762, 10763, 10764, 10766, 10767]);

export const getPickDecksSnapshot = cache(
  (locale: Locale = "en"): Promise<Record<PickDeckKind, PickCard[]> | null> =>
    buildTimeLoad(
      "the decks to pick from",
      async () => {
        const filters = {
          watchProviders: landingPlatforms(locale).map(streamingPlatformProviderFilter).join("|"),
          sortBy: "popularity.desc",
          minRating: 6.5,
        };
        const [movies, shows] = await Promise.all([
          Promise.all([1, 2, 3].map((page) => tmdbDiscoverApi.discoverMovies(page, { ...filters, voteCountGte: 300 }))),
          // Series that began in the last five years. Without it the most popular
          // are the procedurals that have run for twenty – "Law & Order: SVU" and
          // "NCIS" led the Czech deck (December 2026) – and an evening's pick is
          // something to start, not season twenty-seven.
          Promise.all(
            [1, 2, 3].map((page) =>
              tmdbDiscoverApi.discoverTVShows(page, {
                ...filters,
                voteCountGte: 200,
                firstAirDateGte: `${new Date().getUTCFullYear() - 5}-01-01`,
              }),
            ),
          ),
        ]);
        const card = (item: MediaItem): PickCard => ({
          id: item.id,
          mediaType: item.media_type,
          title: item.title,
          releaseDate: item.release_date ?? "",
          posterPath: item.poster_path,
          voteAverage: item.vote_average ?? 0,
          overview: shortOverview(item.overview ?? ""),
        });
        // One film of a franchise, as on `/rate`: three Avengers and two Dunes
        // are one question asked five times.
        const deck = (items: MediaItem[], originalTitles: Map<number, string>) => {
          const seen = new Set<string>();
          return items
            .filter((item) => {
              if (!item.poster_path) return false;
              const franchise = franchiseKey(originalTitles.get(item.id) ?? item.title);
              if (seen.has(franchise)) return false;
              seen.add(franchise);
              return true;
            })
            .slice(0, PICK_DECK_SIZE)
            .map(card);
        };
        const movieResults = movies.flatMap((page) => page.results);
        // Not anime, children's, reality, talk, news or soap: a deck for two
        // adults deciding on an evening.
        const showResults = shows
          .flatMap((page) => page.results)
          .filter((show) => !show.genre_ids?.some((genre) => PICK_SKIPPED_TV_GENRES.has(genre)));
        return {
          movie: deck(
            movieResults.map(convertMovieToMediaItem),
            new Map(movieResults.map((movie) => [movie.id, movie.original_title])),
          ),
          tv: deck(
            showResults.map(convertTVShowToMediaItem),
            new Map(showResults.map((show) => [show.id, show.original_name])),
          ),
        };
      },
      { locale },
    ),
);

async function loadCzechStarters(): Promise<QuickRateTitle[]> {
  const titles: (QuickRateTitle | null)[] = [];
  for (let i = 0; i < CZECH_STARTERS.length; i += AWARD_TITLES_AT_ONCE) {
    titles.push(
      ...(await Promise.all(
        CZECH_STARTERS.slice(i, i + AWARD_TITLES_AT_ONCE).map(async ([id, mediaType]) => {
          try {
            if (mediaType === "movie") {
              const movie = await tmdbApi.getMovieDetails(id);
              return movieStarter({ ...movie, genre_ids: movie.genres.map((genre) => genre.id) });
            }
            const show = await tmdbApi.getTVShowDetails(id);
            return showStarter({ ...show, genre_ids: show.genres.map((genre) => genre.id) });
          } catch (error) {
            if (!isNotFound(error)) throw error;
            console.warn(`${mediaType} ${id} of the Czech titles to rate is gone from TMDB (404); leaving it out.`);
            return null;
          }
        }),
      )),
    );
  }
  return titles.filter((title): title is QuickRateTitle => title !== null && title.posterPath !== null);
}

/**
 * How many of each home row's titles the prerendered page carries.
 *
 * Page one is twenty, and eight rows of twenty cards made the home page over
 * a megabyte of HTML – which Bing reports as too long, and past which it may
 * not cache all of it. Ten still fill a row on a wide screen and give a crawler
 * eighty links; the browser loads each row whole for the visitor's own region
 * a moment later, as it always did, and the rest of the row arrives with it.
 */
export const HOME_SNAPSHOT_ROW_LENGTH = 10;

/** The start of page one of every row on the home page, keyed by row. */
export async function getHomeSnapshot(
  locale: Locale = "en",
): Promise<Record<HomeRow, MediaItem[]> | null> {
  return buildTimeLoad(
    "the home page rows",
    async () => {
      const rows = await Promise.all(
        HOME_ROWS.map(
          async (row) =>
            [
              row,
              (await loadHomeRow(row)).slice(0, HOME_SNAPSHOT_ROW_LENGTH),
            ] as const,
        ),
      );
      return Object.fromEntries(rows) as Record<HomeRow, MediaItem[]>;
    },
    { locale },
  );
}

/**
 * The day a snapshot is taken, in UTC – what a title page shows beside its
 * streaming providers as the day they were checked. Stated in the snapshot
 * rather than read from a clock when the page renders: the prerendered HTML
 * and the browser hydrating it have to print the same day, and the browser's
 * clock is a different one.
 */
function snapshotDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * A title page's snapshot: the details the browser would load, cut down to
 * what the first render shows (`title-details.ts`). Wrapped in `cache` because
 * the page's metadata reads it as well. `null` for a title TMDB answers 404
 * for (see `buildTimeLoad`).
 */
export const getMovieSnapshot = cache(
  (id: number, locale: Locale = "en"): Promise<MovieDetails | null> =>
    buildTimeLoad(
      `film ${id}`,
      async () => ({
        ...movieSnapshot(await tmdbApi.getMovieDetails(id, MOVIE_APPENDED_SECTIONS)),
        snapshot_date: snapshotDate(),
      }),
      { missingIsNull: true, locale },
    ),
);

export const getTVSnapshot = cache(
  (id: number, locale: Locale = "en"): Promise<TVShowDetails | null> =>
    buildTimeLoad(
      `series ${id}`,
      async () => {
        const details = await tmdbApi.getTVShowDetails(id, TV_APPENDED_SECTIONS);
        const today = snapshotDate();
        return {
          ...tvSnapshot(details),
          snapshot_date: today,
          snapshot_runtime: await seriesRuntime(details, today),
        };
      },
      { missingIsNull: true, locale },
    ),
);

/** TMDB's cap on appended responses, so the seasons one request can carry. */
const SEASONS_PER_REQUEST = 20;

/**
 * A series' aired episodes end to end, specials aside, for the "how long to
 * watch it all" answer (`title-answers.ts`). One episode's runtime is no
 * stand-in for the rest – Stranger Things' finale ran 129 minutes – so every
 * season is read, twenty to a request. An aired episode TMDB has no runtime
 * for counts at the average of the rest.
 */
async function seriesRuntime(
  details: TVShowDetails,
  today: string,
): Promise<SeriesRuntime | undefined> {
  const seasons = (details.seasons ?? [])
    .filter((season) => season.season_number > 0 && season.episode_count > 0)
    .map((season) => season.season_number);
  const batches: number[][] = [];
  for (let start = 0; start < seasons.length; start += SEASONS_PER_REQUEST) {
    batches.push(seasons.slice(start, start + SEASONS_PER_REQUEST));
  }
  const answers = await Promise.all(
    batches.map((batch) => getCachedSeasonRuntimes(details.id, batch)),
  );

  let aired = 0;
  let timed = 0;
  let minutes = 0;
  for (const answer of answers) {
    for (const episodes of Object.values(answer)) {
      for (const episode of episodes) {
        if (!episode.air_date || episode.air_date > today) continue;
        aired += 1;
        if (episode.runtime && episode.runtime > 0) {
          timed += 1;
          minutes += episode.runtime;
        }
      }
    }
  }
  if (aired < 2 || timed === 0) return undefined;
  return {
    episodes: aired,
    minutes: Math.round(minutes + (minutes / timed) * (aired - timed)),
  };
}

/**
 * A title's "movies like this" page (`like-titles.ts`). The same TMDB request
 * as the title page's snapshot – the same URL, so the build's fetch cache
 * answers the second of the two – with a different cut taken from it.
 */
export const getMovieLikeSnapshot = cache(
  (id: number, locale: Locale = "en"): Promise<LikePageData | null> =>
    buildTimeLoad(
      `titles like film ${id}`,
      async () =>
        movieLikePage(await tmdbApi.getMovieDetails(id, MOVIE_APPENDED_SECTIONS)),
      { missingIsNull: true, locale },
    ),
);

export const getTVLikeSnapshot = cache(
  (id: number, locale: Locale = "en"): Promise<LikePageData | null> =>
    buildTimeLoad(
      `titles like series ${id}`,
      async () =>
        tvLikePage(await tmdbApi.getTVShowDetails(id, TV_APPENDED_SECTIONS)),
      { missingIsNull: true, locale },
    ),
);

export const getPersonSnapshot = cache(
  (id: number, locale: Locale = "en"): Promise<PersonPageData | null> =>
    buildTimeLoad(
      `person ${id}`,
      async () => personSnapshot(await loadPersonPage(id)),
      { missingIsNull: true, locale },
    ),
);

/** Page one of each object in `sections`, keyed like it. */
async function loadSections<K extends string, T>(
  what: string,
  sections: Record<K, () => Promise<T>>,
  locale: Locale,
): Promise<Record<K, T> | null> {
  return buildTimeLoad(
    what,
    async () => {
      const entries = await Promise.all(
        (Object.keys(sections) as K[]).map(async (key) => [key, await sections[key]()] as const),
      );
      return Object.fromEntries(entries) as Record<K, T>;
    },
    { locale },
  );
}

/** The fixed sections of `/movies`: everything but the filterable grid. */
export function getMovieSectionsSnapshot(
  locale: Locale = "en",
): Promise<MovieSectionsSnapshot | null> {
  return loadSections("the /movies sections", MOVIE_SECTIONS, locale);
}

/** The fixed sections of `/tv-shows`. */
export function getTVSectionsSnapshot(
  locale: Locale = "en",
): Promise<TVSectionsSnapshot | null> {
  return loadSections("the /tv-shows sections", TV_SECTIONS, locale);
}

/** The list on `/people`. Neither page answering fails the build. */
export function getPeopleSnapshot(locale: Locale = "en"): Promise<Person[] | null> {
  return buildTimeLoad(
    "the /people list",
    async () => {
      const people = await loadPopularPeople();
      if (!people) throw new Error("neither page of popular people answered");
      return people;
    },
    { locale },
  );
}

/**
 * Each title's look-up, without the ones TMDB no longer has.
 *
 * A title removed between the listing and its details is not worth failing a
 * deployment over; any other failure is, and goes back to `runLoad` to retry.
 */
async function settledFound<T, R>(items: T[], load: (item: T) => Promise<R>): Promise<R[]> {
  const results = await Promise.allSettled(items.map(load));
  return results.flatMap((result) => {
    if (result.status === "fulfilled") return [result.value];
    if (isNotFound(result.reason)) return [];
    throw result.reason;
  });
}

// A feed the live site does not answer for in this long is read as absent.
const PUBLISHED_FEED_TIMEOUT_MS = 15_000;

/**
 * The titles the feed now live on the site holds (`publishedFeedIds`), so the
 * build keeps them while their dates are in the window.
 *
 * Never a reason to fail a deployment: a 404 is the first build that writes
 * the feed, and any other failure – the site down, a timeout – builds from
 * today's titles alone, which is all the feed was before this read existed.
 */
async function readPublishedFeedIds(kind: CalendarFeedKind, locale: Locale): Promise<number[]> {
  const url = calendarFeedUrl(kind, locale);
  try {
    // No `cache` option, as no TMDB request here has one: the static export
    // renders every route with `dynamic = "error"`, and a `no-store` (or
    // `revalidate: 0`) fetch makes the route throw rather than render – which
    // the catch below took for an unreadable feed on every deploy. Uncached is
    // already the default, and a CI build starts with no data cache to serve
    // an earlier copy from.
    const response = await fetch(url, {
      signal: AbortSignal.timeout(PUBLISHED_FEED_TIMEOUT_MS),
    });
    if (response.status === 404) return [];
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return publishedFeedIds(await response.text(), kind, locale);
  } catch (error) {
    console.warn(`Could not read the published ${url}; building it from today's titles alone.`, error);
    return [];
  }
}

/**
 * The events of one public calendar (`calendar-feeds.ts`), as of the build.
 *
 * Cinema: the region's theatrical releases from discover, then each film's own
 * release dates, because discover lists the film but not the day it opens here.
 * Episodes: the most popular series on the language's streaming services with
 * something airing in the window, then the season or two around it, because a
 * series' details name only its next episode and the feed wants all of them.
 *
 * Both also read every title the published feed holds (`feedCandidateIds`): a
 * subscribed calendar mirrors the file, and a title that dropped out of today's
 * top few dozen would otherwise vanish from it and come back the next day.
 * Whether it stays is then the window's to say, like any other title's.
 */
export const getCalendarFeedSnapshot = cache(
  (kind: CalendarFeedKind, locale: Locale = "en"): Promise<CalendarEvent[] | null> =>
    buildTimeLoad(
      `the ${kind} calendar feed`,
      async () => {
        const window = calendarFeedWindow(kind, todayLocal());
        const pages = [1, 2, 3];
        const published = await readPublishedFeedIds(kind, locale);

        if (kind === "cinema") {
          const listed = (
            await Promise.all(
              pages.map((page) => tmdbDiscoverApi.discoverCinemaReleases(page, window.from, window.to)),
            )
          ).flatMap((page) => page.results);
          const ids = feedCandidateIds(
            listed.filter((film) => !film.adult).map((film) => film.id),
            published,
            CINEMA_FEED_SIZE,
          );
          const films = await settledFound(ids, (id) => tmdbApi.getMovieDetails(id, "release_dates"));
          return cinemaFeedEvents(films, DEFAULT_REGION_FOR[locale], window, locale);
        }

        const watchProviders = landingPlatforms(locale).map(streamingPlatformProviderFilter).join("|");
        const listed = (
          await Promise.all(
            pages.map((page) =>
              tmdbDiscoverApi.discoverAiringBetween(page, window.from, window.to, { watchProviders }),
            ),
          )
        ).flatMap((page) => page.results);
        const ids = feedCandidateIds(
          listed.filter(isFeedShow).map((show) => show.id),
          published,
          EPISODE_FEED_SHOWS,
        );
        const shows = await settledFound(ids, async (id) => {
          const details = await tmdbApi.getTVShowDetails(id);
          const seasons = await settledFound(feedSeasons(details), (season) =>
            tmdbApi.getSeasonDetails(id, season),
          );
          return { details, seasons };
        });
        return episodeFeedEvents(shows, window, locale);
      },
      { locale },
    ),
);
