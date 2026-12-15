import { todayLocal } from "./dates";
import { tmdbApi } from "./tmdb";
import { tmdbDiscoverApi } from "./tmdb-discover";
import {
  getCachedMovieWatchProviders,
  getCachedTVWatchProviders,
  type TMDBRequestOptions,
} from "./tmdb-cache";
import {
  convertMovieToMediaItem,
  convertTVShowToMediaItem,
} from "./media-converters";
import {
  getRegion,
  getSelectedProviderIds,
  getWatchProviderFilter,
} from "./settings";
import { getRegionCode } from "./region";
import { throwIfAllRequestsFailed } from "./tmdb-results";
import { streamingProvidersFor } from "./watch-provider-availability";
import type { MediaItem, MediaType, Movie, TVShow } from "@/types/tmdb";

/** A watchlist entry reduced to what the recommender needs. */
export interface RecommendationSeed {
  id: number;
  mediaType: MediaType;
  title: string;
  /**
   * The viewer's own score out of ten, when they have given one.
   *
   * The only signal here about what someone actually *liked*, as opposed to what
   * they saved or finished – TMDB's average only says what everyone else thought.
   */
  rating?: number;
}

/** A title on the viewer's lists, or hidden from the picks, by identity alone. */
export interface TitleRef {
  id: number;
  mediaType: MediaType;
}

/**
 * Why a title is on the row: the saved or watched titles it was recommended
 * from, strongest first – or, for a pick topped up by genre, the genres.
 */
export type RecommendationReason =
  | { kind: "like"; titles: string[] }
  | { kind: "genres"; mediaType: MediaType; genreIds: number[] };

export interface RecommendationsResult {
  items: MediaItem[];
  /** Titles the picks were actually derived from, for the "Based on ..." line */
  basedOn: string[];
  /** Keyed by `${mediaType}-${id}`; a pick without a nameable reason has none. */
  reasons: Record<string, RecommendationReason>;
}

const EMPTY_RESULT: RecommendationsResult = { items: [], basedOn: [], reasons: {} };
// The two strongest seeds are a reason; a list of six is a bibliography.
const MAX_REASON_TITLES = 2;

// Only the most recent entries drive the query – further seeds cost another
// TMDB round trip while barely moving the ranking. This is the only cap that
// costs anything: everything else on either list is kept, because a title has
// to be *known* to be excluded from the results, and one that fell off the end
// of a truncated list came straight back as a recommendation.
const MAX_SEEDS = 6;
const MAX_TITLE_LENGTH = 200;
const MAX_RESULTS = 20;
// Recommendations of niche titles are often near-empty database entries; a vote
// floor keeps them out. Dropped when it would leave too little to show.
const MIN_VOTE_COUNT = 50;
const MIN_RESULTS_BEFORE_RELAXING = 8;
// Availability has to be checked one title at a time, so cap the shortlist.
const MAX_PROVIDER_CHECKS = 30;
// Below this the carousel looks broken, so it gets topped up by genre.
const MIN_RESULTS_BEFORE_TOPPING_UP = 10;
// Two genres combined ("sci-fi thriller") still describe a taste; a single one
// degenerates into whatever is popular in it right now.
const MAX_TOP_UP_GENRES = 2;
// Below this the viewer has said they did not like it, so it stops being a seed.
// Five rather than six: a middling score is indifference, not a verdict.
const MIN_SEED_RATING = 5;

/**
 * The lists come out of browser storage, which is hand-editable and outlives
 * the shape that wrote it, so the payload is never trusted: only well-formed,
 * de-duplicated entries survive.
 */
export function sanitizeSeeds(input: unknown): RecommendationSeed[] {
  if (!Array.isArray(input)) return [];

  const seen = new Set<string>();
  const seeds: RecommendationSeed[] = [];

  // The browser's lists are unbounded. Every valid entry must reach the
  // exclusion set; only the six leading seeds will cost catalogue requests.
  for (const entry of input) {
    if (!entry || typeof entry !== "object") continue;

    const { id, mediaType, title } = entry as Record<string, unknown>;
    if (!Number.isInteger(id) || (id as number) <= 0) continue;
    if (mediaType !== "movie" && mediaType !== "tv") continue;

    const key = itemKey(id as number, mediaType);
    if (seen.has(key)) continue;
    seen.add(key);

    const { rating } = entry as Record<string, unknown>;

    seeds.push({
      id: id as number,
      mediaType,
      title: typeof title === "string" ? title.slice(0, MAX_TITLE_LENGTH) : "",
      // Out of range, fractional or missing all mean the same thing here: no
      // opinion on record.
      ...(Number.isInteger(rating) &&
      (rating as number) >= 1 &&
      (rating as number) <= 10
        ? { rating: rating as number }
        : {}),
    });
  }

  return seeds;
}

/** Well-formed references only, as `sanitizeSeeds` – the list is browser storage too. */
export function sanitizeTitleRefs(input: unknown): TitleRef[] {
  return sanitizeSeeds(
    Array.isArray(input)
      ? input.map((entry) => (entry && typeof entry === "object" ? { ...entry, title: "" } : entry))
      : input,
  ).map(({ id, mediaType }) => ({ id, mediaType }));
}

/**
 * Build a "Recommended for You" list from the user's watchlist and watched list.
 *
 * Both lists are expected newest-first: the most recently saved titles say the
 * most about what someone wants to watch right now. `watched` titles are never
 * recommended back, and they keep the carousel alive once a watchlist has been
 * worked through – they still describe the same taste. `hidden` are the titles
 * the viewer said they are not interested in: never recommended, never a seed.
 */
export async function getRecommendationsFromWatchlist(
  watchlist: RecommendationSeed[],
  watched: RecommendationSeed[] = [],
  signal?: AbortSignal,
  hidden: TitleRef[] = [],
): Promise<RecommendationsResult> {
  signal?.throwIfAborted();
  if (watchlist.length === 0 && watched.length === 0) return EMPTY_RESULT;
  // Personalised bulk enrichment must yield queued slots to interactive work.
  const options: TMDBRequestOptions = { signal, priority: "background" };

  // Saved titles lead: intent to watch describes the current mood better than a
  // viewing history, which only fills the remaining seed slots. A title can sit
  // on both lists, so the two are de-duplicated against each other here.
  // Everything on either list is excluded from the results, not just the titles
  // used as seeds – which is why `sanitizeSeeds` keeps the whole list rather
  // than the handful the seeds are drawn from.
  const alreadySaved = new Set<string>();
  const combined: RecommendationSeed[] = [];

  for (const entry of [...watchlist, ...watched]) {
    const key = itemKey(entry.id, entry.mediaType);
    if (alreadySaved.has(key)) continue;

    alreadySaved.add(key);
    combined.push(entry);
  }

  // A title someone scored badly is dropped as a seed – "more like the thing I
  // disliked" is the one recommendation nobody wants. It still counts as saved, so
  // it stays out of the results either way.
  const seeds = combined
    .filter((entry) => entry.rating === undefined || entry.rating >= MIN_SEED_RATING)
    .slice(0, MAX_SEEDS);

  // Hidden titles join the exclusions only after the seeds are chosen: one that
  // is also on a list was put there later, and the list is the newer word.
  for (const entry of hidden) alreadySaved.add(itemKey(entry.id, entry.mediaType));

  if (seeds.length === 0) return EMPTY_RESULT;

  const responses = await Promise.allSettled(
    seeds.map((seed) =>
      seed.mediaType === "movie"
        ? tmdbApi.getMovieRecommendations(seed.id, options)
        : tmdbApi.getTVShowRecommendations(seed.id, options),
    ),
  );
  signal?.throwIfAborted();
  throwIfAllRequestsFailed(responses);
  const failedRequests = responses.filter((response) => response.status === "rejected");

  const candidates = new Map<string, Candidate>();
  const basedOn: string[] = [];

  responses.forEach((response, seedIndex) => {
    if (response.status !== "fulfilled") return;

    // A TMDB error payload has no `results`, and unknown titles return none.
    const results = Array.isArray(response.value?.results)
      ? response.value.results
      : [];
    if (results.length === 0) return;

    const seed = seeds[seedIndex];
    if (seed.title) basedOn.push(seed.title);

    results.forEach((result, rank) => {
      if (result.adult) return;
      if (!result.poster_path) return;

      const key = itemKey(result.id, seed.mediaType);
      if (alreadySaved.has(key)) return;

      const contribution =
        seedWeight(seedIndex) *
        ratingWeight(seed.rating) *
        rankWeight(rank, results.length);
      const existing = candidates.get(key);
      const because = { title: seed.title, weight: contribution };

      if (existing) {
        existing.score += contribution;
        existing.seedCount += 1;
        existing.because.push(because);
        return;
      }

      candidates.set(key, {
        item:
          seed.mediaType === "movie"
            ? convertMovieToMediaItem(result as Movie)
            : convertTVShowToMediaItem(result as TVShow),
        score: contribution,
        seedCount: 1,
        because: [because],
      });
    });
  });

  if (candidates.size === 0) {
    // An empty successful seed cannot answer for another seed that failed.
    throwIfAllRequestsFailed(failedRequests);
    return EMPTY_RESULT;
  }

  const ranked = [...candidates.values()].sort(
    (a, b) => finalScore(b) - finalScore(a),
  );

  const wellKnown = ranked.filter(
    (candidate) => candidate.item.vote_count >= MIN_VOTE_COUNT,
  );
  const pool =
    wellKnown.length >= MIN_RESULTS_BEFORE_RELAXING ? wellKnown : ranked;

  const shortlist = pool
    .slice(0, MAX_PROVIDER_CHECKS)
    .map((candidate) => candidate.item);
  signal?.throwIfAborted();
  const streamable = await keepOnlyStreamable(shortlist, failedRequests, options);
  signal?.throwIfAborted();

  const items =
    streamable.length >= MIN_RESULTS_BEFORE_TOPPING_UP
      ? streamable
      : await topUpWithGenreMatches(streamable, ranked, alreadySaved, failedRequests, options);
  signal?.throwIfAborted();

  // Keep useful partial picks, but never treat filtered or empty successes as
  // proof that failed seeds, availability checks or top-ups had nothing to add.
  if (items.length === 0) throwIfAllRequestsFailed(failedRequests);

  const shown = items.slice(0, MAX_RESULTS);
  return { items: shown, basedOn, reasons: reasonsFor(shown, candidates, ranked) };
}

interface Candidate {
  item: MediaItem;
  score: number;
  seedCount: number;
  /** Each seed that recommended it, and how much that seed's vote counted. */
  because: { title: string; weight: number }[];
}

/**
 * What to tell the viewer about each pick. A recommended title names the seeds
 * that pulled hardest for it; a genre top-up names the genres it was found by,
 * which are the same two `topUpWithGenreMatches` searched.
 */
function reasonsFor(
  items: MediaItem[],
  candidates: Map<string, Candidate>,
  ranked: Candidate[],
): Record<string, RecommendationReason> {
  const reasons: Record<string, RecommendationReason> = {};
  const genres: Record<MediaType, number[]> = {
    movie: topGenres(ranked, "movie").map(Number),
    tv: topGenres(ranked, "tv").map(Number),
  };

  for (const item of items) {
    const key = itemKey(item.id, item.media_type);
    const candidate = candidates.get(key);

    if (candidate) {
      const titles = [...candidate.because]
        .sort((a, b) => b.weight - a.weight)
        .map((entry) => entry.title)
        .filter((title, index, all) => title && all.indexOf(title) === index)
        .slice(0, MAX_REASON_TITLES);
      if (titles.length > 0) reasons[key] = { kind: "like", titles };
    } else if (genres[item.media_type].length > 0) {
      reasons[key] = { kind: "genres", mediaType: item.media_type, genreIds: genres[item.media_type] };
    }
  }

  return reasons;
}

function itemKey(id: number, mediaType: MediaType): string {
  return `${mediaType}-${id}`;
}

// Later seeds count for less: the watchlist arrives newest-first and a title
// saved yesterday describes the current mood better than one saved a year ago.
function seedWeight(index: number): number {
  return 1 - index * 0.1;
}

/**
 * How much a seed counts for, given what the viewer thought of it.
 *
 * An unrated seed keeps its full weight – no opinion is not a bad opinion, and
 * most titles will never be scored. Among the rated ones a five barely pulls and
 * a ten pulls half again as hard, so a handful of favourites shape the row more
 * than a long tail of things someone merely finished.
 */
function ratingWeight(rating?: number): number {
  if (rating === undefined) return 1;

  return 0.8 + ((rating - MIN_SEED_RATING) / 5) * 0.7;
}

// TMDB returns recommendations best-match-first, so respect that ordering.
function rankWeight(rank: number, total: number): number {
  return (total - rank) / total;
}

function finalScore(candidate: Candidate): number {
  // A title recommended by several saved entries is a much stronger signal than
  // one top-ranked match, and the rating only breaks ties between them.
  const agreement = 1 + 0.25 * (candidate.seedCount - 1);
  const quality = 0.7 + 0.3 * (candidate.item.vote_average / 10);
  return candidate.score * agreement * quality;
}

/**
 * Honour the "Streaming only" profile setting. The recommendations endpoint
 * takes no provider parameters, so availability is verified per title through
 * the same cached endpoint the cards use – hence the capped shortlist.
 */
async function keepOnlyStreamable(
  items: MediaItem[],
  failedRequests: PromiseRejectedResult[],
  options: TMDBRequestOptions,
): Promise<MediaItem[]> {
  options.signal?.throwIfAborted();
  const filter = getWatchProviderFilter();
  const providerIds = getSelectedProviderIds();

  // Matches the rest of the app: with no platforms picked there is nothing to
  // filter by, so everything is shown.
  if (filter !== "streaming-only" || providerIds.length === 0) return items;

  const regionCode = getRegionCode(getRegion());
  const selected = new Set(providerIds);

  const availability = await Promise.allSettled(
    items.map((item) =>
      item.media_type === "movie"
        ? getCachedMovieWatchProviders(item.id, regionCode, options)
        : getCachedTVWatchProviders(item.id, regionCode, options),
    ),
  );
  options.signal?.throwIfAborted();
  failedRequests.push(...availability.filter((result) => result.status === "rejected"));
  throwIfAllRequestsFailed(availability);

  return items.filter((_, index) => {
    const result = availability[index];
    if (result.status !== "fulfilled") return false;

    const streaming = streamingProvidersFor(result.value.results?.[regionCode]);
    return streaming.some((provider) => selected.has(provider.provider_id));
  });
}

/**
 * A short watchlist yields few recommendations, and the streaming filter can
 * cut those down to a handful more. Both cases are topped up with the genres
 * the recommendations keep pointing at, through the same discover path the rest
 * of the app uses – so region and platform settings still apply.
 */
async function topUpWithGenreMatches(
  items: MediaItem[],
  candidates: Candidate[],
  alreadySaved: Set<string>,
  failedRequests: PromiseRejectedResult[],
  options: TMDBRequestOptions,
): Promise<MediaItem[]> {
  options.signal?.throwIfAborted();
  // Movies and TV shows have separate genre vocabularies, so each media type
  // needs its own profile and its own query.
  const movieGenres = topGenres(candidates, "movie");
  const tvGenres = topGenres(candidates, "tv");
  if (movieGenres.length === 0 && tvGenres.length === 0) return items;

  const today = todayLocal();

  const [movies, shows] = await Promise.allSettled([
    movieGenres.length > 0
      ? tmdbDiscoverApi
          .discoverMovies(1, {
            // Comma is AND for TMDB: both genres have to match, which keeps the
            // fill close to the taste instead of drifting to general hits.
            genre: movieGenres.join(","),
            sortBy: "popularity.desc",
            voteCountGte: MIN_VOTE_COUNT,
            primaryReleaseDateLte: today,
          }, options)
      : null,
    tvGenres.length > 0
      ? tmdbDiscoverApi
          .discoverTVShows(1, {
            genre: tvGenres.join(","),
            sortBy: "popularity.desc",
            voteCountGte: MIN_VOTE_COUNT,
            firstAirDateLte: today,
          }, options)
      : null,
  ]);
  options.signal?.throwIfAborted();
  failedRequests.push(...[movies, shows].filter((result) => result.status === "rejected"));

  // A failed optional top-up must not hide picks already found. When the
  // top-up is the only source of playable titles, a complete outage needs the
  // same retry notice as a failed recommendation or availability lookup.
  if (items.length === 0) {
    throwIfAllRequestsFailed([
      ...(movieGenres.length > 0 ? [movies] : []),
      ...(tvGenres.length > 0 ? [shows] : []),
    ]);
  }

  const movieItems = (movies.status === "fulfilled" ? movies.value?.results ?? [] : [])
    .map(convertMovieToMediaItem);
  const tvItems = (shows.status === "fulfilled" ? shows.value?.results ?? [] : [])
    .map(convertTVShowToMediaItem);

  const seen = new Set([
    ...alreadySaved,
    ...items.map((item) => itemKey(item.id, item.media_type)),
  ]);
  const toppedUp = [...items];

  // Interleaved so a watchlist spanning both keeps both in the carousel.
  for (
    let index = 0;
    index < Math.max(movieItems.length, tvItems.length);
    index++
  ) {
    for (const item of [movieItems[index], tvItems[index]]) {
      if (!item || !item.poster_path) continue;

      const key = itemKey(item.id, item.media_type);
      if (seen.has(key)) continue;

      seen.add(key);
      toppedUp.push(item);
    }
  }

  return toppedUp;
}

/** The genres the recommendations lean on, strongest first. */
function topGenres(candidates: Candidate[], mediaType: MediaType): string[] {
  const weights = new Map<number, number>();

  for (const candidate of candidates) {
    if (candidate.item.media_type !== mediaType) continue;

    for (const genreId of candidate.item.genre_ids ?? []) {
      weights.set(genreId, (weights.get(genreId) ?? 0) + finalScore(candidate));
    }
  }

  return [...weights.entries()]
    .sort(([, a], [, b]) => b - a)
    .slice(0, MAX_TOP_UP_GENRES)
    .map(([genreId]) => String(genreId));
}
