/**
 * A link to a film or a series, from wherever people keep them – IMDb, ČSFD,
 * Letterboxd, Wikipedia, a streaming service – read into what it can tell
 * TMDB.
 *
 * Three kinds of link, by how much they carry:
 *
 * - An id TMDB can look up: its own (and this site's, which are TMDB's),
 *   IMDb's `tt…`, Wikidata's `Q…`, and a Wikipedia article, which names its
 *   Wikidata item (`resolveTitleLink`). These go straight to the title.
 * - A name in the address: ČSFD's `/film/1234-pelisky/`, Letterboxd's
 *   `/film/dune-2021/`, Trakt, JustWatch, Apple TV… Those ids mean nothing to
 *   TMDB, but the words do – its search finds "Pelíšky" from "pelisky" – so
 *   they become a search, with the year and kind where the address has them.
 * - Neither: Netflix's `/title/80057281`, a short link. Only the service that
 *   issued the number can read it, and a static site cannot ask it.
 *
 * Pure: reading a link needs no network. `resolveTitleLink` in
 * `title-link-data.ts` does the lookups.
 */

import type { MediaType } from "@/types/tmdb";

export type TitleLink =
  /** TMDB's own id: a TMDB or WatchList address. */
  | { kind: "title"; source: string; mediaType: MediaType; id: number }
  /** An id TMDB's `/find` takes. */
  | { kind: "external"; source: string; externalSource: "imdb_id" | "wikidata_id"; externalId: string }
  /** An article, whose Wikidata item TMDB knows. */
  | { kind: "wikipedia"; source: string; lang: string; article: string }
  /** A name read out of the address. */
  | { kind: "search"; source: string; query: string; year: number | null; mediaType: MediaType | null }
  /** A link this site recognises but whose id only its own service reads. */
  | { kind: "unreadable"; source: string }
  /** A link from somewhere else entirely. */
  | { kind: "unknown"; host: string };

const URL_IN_TEXT = /https?:\/\/[^\s<>"'«»“”]+/i;
/** "imdb.com/title/tt…", pasted without its scheme. */
const BARE_ADDRESS = /^(?:[a-z0-9-]+\.)+[a-z]{2,}\/\S*$/i;
const IMDB_ID = /^tt\d{5,10}$/;
/** Amazon's ASIN ("B0B8SQT4V3") or Prime Video's own id ("0KRGHG…"), not a name. */
const STORE_ID = /^(?=[A-Z]*\d)[A-Z0-9]{10,}$/;
const WIKIDATA_ID = /^Q\d+$/;

/** The year a title came out, if a slug ends with one plausibly. */
function plausibleYear(word: string): number | null {
  if (!/^\d{4}$/.test(word)) return null;
  const year = Number(word);
  return year >= 1888 && year <= new Date().getUTCFullYear() + 5 ? year : null;
}

/**
 * Words out of an address segment: "dune-2021" → "dune" of 2021,
 * "the_matrix" → "the matrix". Where the site puts its own id in front
 * (ČSFD, Kinobox: "1234-pelisky"), `leadingId` drops it – unless it is all
 * there is, as in "599424-1917".
 */
export function slugQuery(
  slug: string,
  { leadingId = false }: { leadingId?: boolean } = {},
): { query: string; year: number | null } | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(slug);
  } catch {
    decoded = slug;
  }
  const words = decoded
    .replace(/\.html?$/i, "")
    .split(/[-_+\s]+/)
    .filter(Boolean);
  if (leadingId && words.length > 1 && /^\d+$/.test(words[0])) words.shift();
  let year: number | null = null;
  if (words.length > 1) {
    year = plausibleYear(words[words.length - 1]);
    if (year !== null) words.pop();
  }
  const query = words.join(" ").trim();
  return query ? { query, year } : null;
}

function search(
  source: string,
  slug: string | undefined,
  mediaType: MediaType | null = null,
  leadingId = false,
): TitleLink {
  const read = slug ? slugQuery(slug, { leadingId }) : null;
  return read
    ? { kind: "search", source, query: read.query, year: read.year, mediaType }
    : { kind: "unreadable", source };
}

/** The segment after `marker` in a path, if there is one. */
function after(segments: string[], marker: string | RegExp): string | undefined {
  const at = segments.findIndex((segment) =>
    typeof marker === "string" ? segment === marker : marker.test(segment),
  );
  return at === -1 ? undefined : segments[at + 1];
}

/** "slug-1396" – this site's and TMDB's addresses end with the id. */
function trailingId(value: string | undefined | null): number | null {
  const match = value?.match(/(?:^|-)(\d+)$/);
  const id = match ? Number(match[1]) : NaN;
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function readUrl(url: URL): TitleLink {
  const host = url.hostname.toLowerCase().replace(/^(?:www|m|mobile)\./, "");
  const segments = url.pathname.split("/").filter(Boolean);
  const path = url.pathname;

  if (host === "imdb.com" || host.endsWith(".imdb.com")) {
    const id = path.match(/\/title\/(tt\d{5,10})/)?.[1];
    return id
      ? { kind: "external", source: "IMDb", externalSource: "imdb_id", externalId: id }
      : { kind: "unreadable", source: "IMDb" };
  }
  if (host === "imdb.to") return { kind: "unreadable", source: "IMDb" };

  if (host === "themoviedb.org") {
    const match = path.match(/\/(movie|tv)\/(\d+)/);
    return match
      ? { kind: "title", source: "TMDB", mediaType: match[1] as MediaType, id: Number(match[2]) }
      : { kind: "unreadable", source: "TMDB" };
  }

  if (host === "watch-list.me") {
    // `/movie/slug-1` for a prerendered title, `/movie?id=slug-1` for the rest,
    // under `/cs` in Czech.
    const kind = segments.find((segment) => segment === "movie" || segment === "tv") as
      | MediaType
      | undefined;
    const id = trailingId(after(segments, kind ?? "") ?? url.searchParams.get("id"));
    return kind && id
      ? { kind: "title", source: "WatchList", mediaType: kind, id }
      : { kind: "unreadable", source: "WatchList" };
  }

  if (host === "wikidata.org") {
    const id = path.match(/\/(?:wiki|entity)\/(Q\d+)/)?.[1];
    return id
      ? { kind: "external", source: "Wikidata", externalSource: "wikidata_id", externalId: id }
      : { kind: "unreadable", source: "Wikidata" };
  }

  const wikipedia = host.match(/^([a-z][a-z-]*)(?:\.m)?\.wikipedia\.org$/);
  if (wikipedia) {
    const raw = path.match(/^\/wiki\/(.+)$/)?.[1];
    if (!raw) return { kind: "unreadable", source: "Wikipedia" };
    let article = raw;
    try {
      article = decodeURIComponent(raw);
    } catch {
      // Kept as it came: the API reads it either way.
    }
    return { kind: "wikipedia", source: "Wikipedia", lang: wikipedia[1], article: article.replace(/_/g, " ") };
  }

  if (host === "csfd.cz" || host === "csfd.sk") {
    // `/film/1234-pelisky/` and a series' season `/film/1234-ordinace/5678-serie-1/`
    // – the title is the first.
    return search("ČSFD", after(segments, "film"), null, true);
  }
  if (host === "kinobox.cz") return search("Kinobox", after(segments, "film"), null, true);
  if (host === "serialzone.cz") return search("SerialZone", after(segments, "serial"), "tv");

  if (host === "letterboxd.com") return search("Letterboxd", after(segments, "film"), "movie");
  if (host === "boxd.it") return { kind: "unreadable", source: "Letterboxd" };

  if (host === "trakt.tv" || host === "app.trakt.tv") {
    const movie = after(segments, "movies");
    return movie ? search("Trakt", movie, "movie") : search("Trakt", after(segments, "shows"), "tv");
  }

  if (host === "justwatch.com") {
    const movie = after(segments, /^(?:movie|film|pelicula|filme)$/);
    if (movie) return search("JustWatch", movie, "movie");
    return search("JustWatch", after(segments, /^(?:tv-show|tv-series|serial|serie|tv-serie)$/), "tv");
  }

  if (host === "rottentomatoes.com") {
    const movie = after(segments, "m");
    return movie ? search("Rotten Tomatoes", movie, "movie") : search("Rotten Tomatoes", after(segments, "tv"), "tv");
  }

  if (host === "metacritic.com") {
    const movie = after(segments, "movie");
    return movie ? search("Metacritic", movie, "movie") : search("Metacritic", after(segments, "tv"), "tv");
  }

  if (host === "tv.apple.com") {
    const movie = after(segments, "movie");
    return movie ? search("Apple TV", movie, "movie") : search("Apple TV", after(segments, "show"), "tv");
  }

  if (host === "disneyplus.com") {
    const movie = after(segments, "movies");
    if (movie) return search("Disney+", movie, "movie");
    return search("Disney+", after(segments, "series"), "tv");
  }

  if (
    host === "primevideo.com" ||
    host.endsWith(".primevideo.com") ||
    host === "amazon.com" ||
    host.startsWith("amazon.")
  ) {
    // `/detail/The-Boys/0KRGHG…` names the title; `/detail/0KRGHG…` does not,
    // and nor does the app's share, `/detail/0KRGHG…/ref=atv_dp_share_cu_r`,
    // or Amazon's `/gp/video/detail/B0B8SQT4V3/ref=…`: what follows `detail`
    // there is the id, and after it only the tracking segment.
    const at = segments.indexOf("detail");
    const name = at === -1 ? undefined : segments[at + 1];
    const id = at === -1 ? undefined : segments[at + 2];
    const named = name && id && !id.startsWith("ref=") && !STORE_ID.test(name) ? name : undefined;
    return search("Prime Video", named);
  }

  if (host === "netflix.com") return { kind: "unreadable", source: "Netflix" };
  if (host === "hbomax.com" || host === "max.com" || host.endsWith(".hbomax.com") || host.endsWith(".max.com")) {
    return { kind: "unreadable", source: "HBO Max" };
  }
  if (host === "skyshowtime.com") return { kind: "unreadable", source: "SkyShowtime" };

  return { kind: "unknown", host };
}

/**
 * A link as a sentence ends it: its full stop is not part of it, and nor is a
 * closing bracket the address never opened – "(see https://…/Dune_(2021_film))".
 * A bracket it did open stays: Wikipedia's "Dune_(2021_film)" ends with one.
 * One pass from the end, so a run of brackets costs no more than its length.
 */
function trimSentenceEnd(found: string): string {
  // Opened minus closed, for each kind of bracket the address can contain.
  let parens = 0;
  let squares = 0;
  for (const char of found) {
    if (char === "(") parens += 1;
    else if (char === ")") parens -= 1;
    else if (char === "[") squares += 1;
    else if (char === "]") squares -= 1;
  }
  let end = found.length;
  while (end > 0) {
    const char = found[end - 1];
    if (".,;:!?".includes(char)) {
      end -= 1;
    } else if (char === ")" && parens < 0) {
      parens += 1;
      end -= 1;
    } else if (char === "]" && squares < 0) {
      squares += 1;
      end -= 1;
    } else {
      break;
    }
  }
  return found.slice(0, end);
}

/**
 * The link in what was pasted or shared, read; null for plain words, which
 * are a search like any other. Shared text often wraps the link in a
 * sentence ("Check out Dune on IMDb: https://…"), so the first address in it
 * is the one read. A bare `tt…` is an IMDb id and a bare `Q…` a Wikidata one.
 */
export function parseTitleLink(input: string): TitleLink | null {
  const text = input.trim();
  if (IMDB_ID.test(text)) {
    return { kind: "external", source: "IMDb", externalSource: "imdb_id", externalId: text };
  }
  if (WIKIDATA_ID.test(text)) {
    return { kind: "external", source: "Wikidata", externalSource: "wikidata_id", externalId: text };
  }

  const found = text.match(URL_IN_TEXT)?.[0] ?? (BARE_ADDRESS.test(text) ? `https://${text}` : null);
  if (!found) return null;
  const address = trimSentenceEnd(found);
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return null;
  }
  return readUrl(url);
}

/**
 * What the search page reads when the app was shared to: the link, else the
 * text that came with it, else its title. A share opens `/search?url=…&text=…`
 * (`web-manifest.ts`), and apps disagree on where they put the link.
 */
export function sharedQuery(params: { get(name: string): string | null }): string {
  for (const name of ["q", "url", "text", "title"]) {
    const value = params.get(name)?.trim();
    if (value) return value;
  }
  return "";
}

const URLS_IN_TEXT = new RegExp(URL_IN_TEXT.source, "gi");
/** A name in quotes, as a share puts it: Watch "Wednesday" on Netflix. */
const QUOTED = /["“„«]([^"“”„«»]+)["”“»]/;

/**
 * What a share says about its title besides a link no one but its service
 * can read – Netflix's numbers, a host this site does not know: the name it
 * quotes, else the shared title or text without the link and without a
 * page's " | Netflix Official Site". Empty when there is nothing but the link.
 * The title comes before the text: Chrome and YouTube put the page's or the
 * video's name there and only the address in the text.
 */
export function wordsBesideLink(params: { get(name: string): string | null }): string {
  for (const name of ["q", "title", "text", "url"]) {
    const words = (params.get(name) ?? "")
      .replace(URLS_IN_TEXT, " ")
      .split(/\s+/)
      // "netflix.com/title/80057281", pasted without its scheme.
      .filter((word) => word && !BARE_ADDRESS.test(word))
      .join(" ");
    if (!words) continue;
    const quoted = words.match(QUOTED)?.[1]?.trim();
    const named = (quoted || words.split(" | ")[0])
      .replace(/^[\s\-–—:,;.!?]+|[\s\-–—:,;!?]+$/g, "")
      .trim();
    if (named) return named;
  }
  return "";
}

/** The sources whose links lead to a title, for the page that says so. */
export const READABLE_SOURCES = [
  "IMDb",
  "ČSFD",
  "TMDB",
  "Letterboxd",
  "Wikipedia",
  "Trakt",
  "JustWatch",
  "Rotten Tomatoes",
  "Apple TV",
] as const;
