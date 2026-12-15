import type { Locale } from "@/i18n/locale";
import type { MediaItem, MediaType, Movie, TVShow } from "@/types/tmdb";

/**
 * Quick rate – `/rate`: a new visitor says what they thought of titles most
 * people have seen, one card at a time, and the recommendations have something
 * to start from. Until then "Recommended for you" has no seeds and shows
 * nothing at all.
 *
 * The cards are the most-voted titles on TMDB, read at build time – the nearest
 * thing TMDB has to "most people have seen it" – with the films of the last
 * few years and the series mixed in, and in Czech the films and series Czechs
 * actually grew up on. TMDB's Czech titles with the most votes are the New
 * Wave the rest of the world studies ("Sedmikrásky", "Valerie"), not what
 * plays every Christmas, so those are a list here instead: each id checked
 * against TMDB's own name and year (December 2026).
 */

export interface QuickRateTitle {
  id: number;
  mediaType: MediaType;
  title: string;
  /** For telling the parts of a franchise apart – see `franchiseKey`. */
  originalTitle: string;
  releaseDate: string;
  posterPath: string | null;
  voteAverage: number;
  genreIds: number[];
}

/** Ratings and "want to watch" together: past this many, the picks are worth showing. */
export const QUICK_RATE_GOAL = 10;

/** How many cards the page carries. Someone who knows none of sixty has a reason to stop. */
export const QUICK_RATE_POOL_SIZE = 60;

/**
 * The four answers for a title someone has seen, and the score each one saves.
 * A score has to be out of ten – it is the same score the title's own page
 * gives – and these are where the four words sit on that scale. Below five the
 * recommender stops using a title as a seed (`MIN_SEED_RATING`), which is what
 * "did not like it" should do.
 */
export const QUICK_RATE_SCORES = [
  { value: 3, label: { en: "Didn't like it", cs: "Nebavilo mě" } },
  { value: 6, label: { en: "It was OK", cs: "Ušlo to" } },
  { value: 8, label: { en: "Liked it", cs: "Líbilo se" } },
  { value: 10, label: { en: "Loved it", cs: "Skvělé" } },
] as const;

/**
 * Czech films and series nearly everyone in Czechia has seen, the old ones
 * from television's reruns and the new ones from the cinema. In no particular
 * order: the page interleaves them with the rest.
 */
export const CZECH_STARTERS: readonly (readonly [number, MediaType])[] = [
  [15387, "movie"], // Pelíšky (1999)
  [8703, "movie"], // Tři oříšky pro Popelku (1973)
  [6079, "movie"], // Vratné lahve (2007)
  [17784, "tv"], // Arabela (1980)
  [784, "movie"], // Kolja (1996)
  [50873, "movie"], // S tebou mě baví svět (1983)
  [37738, "tv"], // Okresní přebor (2010)
  [18141, "movie"], // Obecná škola (1991)
  [31410, "movie"], // Vesničko má středisková (1985)
  [5464, "tv"], // Návštěvníci (1983)
  [85621, "movie"], // Muži v naději (2011)
  [20629, "movie"], // Limonádový Joe aneb Koňská opera (1964)
  [85328, "tv"], // MOST! (2019)
  [36994, "movie"], // Slunce, seno, jahody (1984)
  [501738, "movie"], // Šarlatán (2020)
  [5322, "tv"], // Chalupáři (1975)
  [29937, "movie"], // Musíme si pomáhat (2000)
  [36414, "movie"], // Kulový blesk (1979)
  [50838, "tv"], // Vyprávěj (2009)
  [234426, "movie"], // Jáchyme, hoď ho do stroje! (1974)
  [75023, "movie"], // „Marečku, podejte mi pero!“ (1976)
  [16088, "tv"], // Nemocnice na kraji města (1978)
  [31321, "movie"], // Samotáři (2000)
  [15813, "movie"], // Tmavomodrý svět (2001)
  [155277, "tv"], // Devadesátky (2022)
  [41228, "movie"], // Pyšná princezna (1952)
  [66063, "movie"], // Účastníci zájezdu (2006)
  [19384, "tv"], // Comeback (2008)
  [46632, "movie"], // Ať žijí duchové! (1977)
  [572208, "movie"], // Ženy v běhu (2019)
  [68406, "tv"], // Pustina (2016)
  [12555, "movie"], // Obsluhoval jsem anglického krále (2007)
  [47396, "movie"], // Anděl Páně (2005)
  [1071815, "movie"], // Bod obnovy (2023)
  [36892, "movie"], // Jak vytrhnout velrybě stoličku (1977)
  [82716, "movie"], // Princezna ze mlejna (1994)
];

/** Where the cards come from, before they are dealt. */
export interface StarterSources {
  /** The most-voted films of all time. */
  movies: QuickRateTitle[];
  /** The most-voted films of the last few years. */
  recent: QuickRateTitle[];
  /** The most-voted series. */
  shows: QuickRateTitle[];
  /** The tree's own country's titles: `CZECH_STARTERS` in Czech, none in English. */
  local: QuickRateTitle[];
}

/**
 * The order the sources are dealt in, round after round. Mostly films, because
 * more people have seen a given film than a given series; in Czech every third
 * card is Czech.
 */
const DEAL: Record<Locale, (keyof StarterSources)[]> = {
  en: ["movies", "movies", "shows", "recent", "movies", "shows"],
  cs: ["movies", "local", "shows", "recent", "local", "movies"],
};

/**
 * The word a franchise goes by: "Avengers: Endgame" and "The Avengers" are both
 * "avengers", "Deadpool & Wolverine" is "deadpool", "Iron Man 3" is "iron". The
 * most-voted films are a third Marvel, and nobody needs to rate four Avengers
 * to say whether they like them. The first word of three letters or more, so
 * that "S tebou mě baví svět" is not "s"; read from the original title, which
 * is the same in both trees. Too eager now and then – "Captain America" and
 * "Captain Marvel" meet – which costs a card, not a wrong answer.
 */
export function franchiseKey(originalTitle: string): string {
  const words = originalTitle
    .toLowerCase()
    .replace(/^(the|a|an)\s+/, "")
    .split(/[^\p{L}\p{N}-]+/u)
    .filter(Boolean);
  return words.find((word) => word.length >= 3) ?? words[0] ?? "";
}

/**
 * Deal the sources into one deck: round after round in `DEAL`'s order, each
 * title once and each franchise once, until the deck is full or every source
 * has run out.
 */
export function starterPool(sources: StarterSources, locale: Locale): QuickRateTitle[] {
  const pool: QuickRateTitle[] = [];
  const seen = new Set<string>();
  const franchises = new Set<string>();
  const next = { movies: 0, recent: 0, shows: 0, local: 0 };

  const take = (source: keyof StarterSources): boolean => {
    const list = sources[source];
    while (next[source] < list.length) {
      const title = list[next[source]++];
      const key = quickRateKey(title);
      const franchise = `${title.mediaType}:${franchiseKey(title.originalTitle)}`;
      if (seen.has(key) || franchises.has(franchise)) continue;
      seen.add(key);
      franchises.add(franchise);
      pool.push(title);
      return true;
    }
    return false;
  };

  while (pool.length < QUICK_RATE_POOL_SIZE) {
    let dealt = false;
    for (const source of DEAL[locale]) {
      if (pool.length >= QUICK_RATE_POOL_SIZE) break;
      // A source that ran out passes its turn to the next one.
      if (take(source)) dealt = true;
    }
    if (!dealt) break;
  }
  return pool;
}

export function quickRateKey(title: { id: number; mediaType: MediaType }): string {
  return `${title.mediaType}-${title.id}`;
}

/** A title as an answer remembers it: enough to take it back, and to say which it was. */
export interface QuickRateRef {
  id: number;
  mediaType: MediaType;
  title: string;
}

/**
 * One answer on `/rate`, newest last, so that Back takes the last one. A score
 * remembers what it wrote – the value, and whether it was the score that marked
 * the title watched – because Back undoes only that: a score changed since, on
 * the title's page or in another tab, is the visitor's newer word and stays.
 */
export type QuickRateAnswer =
  | { kind: "rated"; ref: QuickRateRef; value: number; wasWatched: boolean }
  | { kind: "queued"; ref: QuickRateRef }
  | { kind: "skipped"; ref: QuickRateRef };

export function quickRateRef(title: QuickRateTitle): QuickRateRef {
  return { id: title.id, mediaType: title.mediaType, title: title.title };
}

/** Ratings and "want to watch" – what the progress counts. "Haven't seen it" says nothing. */
export function quickRateSaid(answers: readonly QuickRateAnswer[]): number {
  return answers.filter((answer) => answer.kind !== "skipped").length;
}

function readRef(value: unknown): QuickRateRef | null {
  if (typeof value !== "object" || value === null) return null;
  const { id, mediaType, title } = value as Record<string, unknown>;
  if (typeof id !== "number" || !Number.isSafeInteger(id) || id <= 0) return null;
  if (mediaType !== "movie" && mediaType !== "tv") return null;
  return { id, mediaType, title: typeof title === "string" ? title : "" };
}

/**
 * The answers a tab kept for a profile (session storage, so a reload keeps the
 * progress and Back). Read strictly: anything malformed is left out, and a
 * title answered twice keeps its first answer, since Back could otherwise take
 * one title back twice.
 */
export function parseQuickRateAnswers(raw: string | null): QuickRateAnswer[] {
  if (!raw) return [];
  let stored: unknown;
  try {
    stored = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(stored)) return [];

  const answers: QuickRateAnswer[] = [];
  const seen = new Set<string>();
  for (const entry of stored) {
    if (typeof entry !== "object" || entry === null) continue;
    const { kind, value, wasWatched } = entry as Record<string, unknown>;
    const ref = readRef((entry as Record<string, unknown>).ref);
    if (!ref || seen.has(quickRateKey(ref))) continue;
    if (kind === "rated") {
      if (!QUICK_RATE_SCORES.some((score) => score.value === value)) continue;
      answers.push({ kind, ref, value: value as number, wasWatched: wasWatched === true });
    } else if (kind === "queued" || kind === "skipped") {
      answers.push({ kind, ref });
    } else {
      continue;
    }
    seen.add(quickRateKey(ref));
  }
  return answers;
}

export function movieStarter(movie: Movie): QuickRateTitle {
  return {
    id: movie.id,
    mediaType: "movie",
    title: movie.title,
    originalTitle: movie.original_title || movie.title,
    releaseDate: movie.release_date ?? "",
    posterPath: movie.poster_path ?? null,
    voteAverage: movie.vote_average ?? 0,
    genreIds: movie.genre_ids ?? [],
  };
}

export function showStarter(show: TVShow): QuickRateTitle {
  return {
    id: show.id,
    mediaType: "tv",
    title: show.name,
    originalTitle: show.original_name || show.name,
    releaseDate: show.first_air_date ?? "",
    posterPath: show.poster_path ?? null,
    voteAverage: show.vote_average ?? 0,
    genreIds: show.genre_ids ?? [],
  };
}

/** What the lists and the score store are written with. */
export function starterMediaItem(title: QuickRateTitle): MediaItem {
  return {
    id: title.id,
    title: title.title,
    overview: "",
    poster_path: title.posterPath,
    backdrop_path: null,
    release_date: title.releaseDate,
    vote_average: title.voteAverage,
    vote_count: 0,
    genre_ids: title.genreIds,
    media_type: title.mediaType,
  };
}
