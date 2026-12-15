// The lookups behind a pasted or shared link (`title-links.ts` reads it).

import { tmdbApi } from "./tmdb";
import { fetchJsonWithRetry } from "./fetch-with-retry";
import { convertMovieToMediaItem, convertTVShowToMediaItem } from "./media-converters";
import type { TitleLink } from "./title-links";
import type { MediaItem, MediaType, MovieDetails, TVShowDetails } from "@/types/tmdb";

/** A title's details, as a card takes them. */
async function titleCard(mediaType: MediaType, id: number): Promise<MediaItem> {
  if (mediaType === "movie") {
    const details: MovieDetails = await tmdbApi.getMovieDetails(id);
    return {
      id: details.id,
      title: details.title,
      overview: details.overview,
      poster_path: details.poster_path,
      backdrop_path: details.backdrop_path,
      release_date: details.release_date ?? "",
      vote_average: details.vote_average,
      vote_count: details.vote_count,
      genre_ids: details.genres?.map((genre) => genre.id) ?? [],
      media_type: "movie",
    };
  }
  const details: TVShowDetails = await tmdbApi.getTVShowDetails(id);
  return {
    id: details.id,
    title: details.name,
    overview: details.overview,
    poster_path: details.poster_path,
    backdrop_path: details.backdrop_path,
    release_date: details.first_air_date ?? "",
    vote_average: details.vote_average,
    vote_count: details.vote_count,
    genre_ids: details.genres?.map((genre) => genre.id) ?? [],
    media_type: "tv",
  };
}

async function findByExternalId(
  externalSource: "imdb_id" | "wikidata_id",
  externalId: string,
): Promise<MediaItem[]> {
  const found = await tmdbApi.findByExternalId(externalSource, externalId);
  const titles = [
    ...(found.movie_results ?? []).map(convertMovieToMediaItem),
    ...(found.tv_results ?? []).map(convertTVShowToMediaItem),
  ];
  if (titles.length > 0) return titles;
  // An episode's or a season's IMDb page: the series it belongs to.
  const showId = found.tv_episode_results?.[0]?.show_id ?? found.tv_season_results?.[0]?.show_id;
  return showId ? [await titleCard("tv", showId)] : [];
}

/**
 * A Wikipedia article's Wikidata item, through the article's own wiki – the
 * one id TMDB keeps for it. Follows redirects, so a link to "Pelisky" finds
 * "Pelíšky". `origin=*` is what lets a browser read the answer.
 */
async function wikidataItem(lang: string, article: string): Promise<string | null> {
  const url = new URL(`https://${lang}.wikipedia.org/w/api.php`);
  url.searchParams.set("action", "query");
  url.searchParams.set("prop", "pageprops");
  url.searchParams.set("ppprop", "wikibase_item");
  url.searchParams.set("redirects", "1");
  url.searchParams.set("titles", article);
  url.searchParams.set("format", "json");
  url.searchParams.set("origin", "*");
  const { response, data } = await fetchJsonWithRetry<{
    query?: { pages?: Record<string, { pageprops?: { wikibase_item?: string } }> };
  }>(url.toString());
  if (!response.ok || !data) throw new Error(`Wikipedia answered ${response.status}`);
  const pages = Object.values(data.query?.pages ?? {});
  return pages[0]?.pageprops?.wikibase_item ?? null;
}

/**
 * The titles a link leads to: one, as a rule; none when TMDB does not know
 * the id; occasionally two, when an IMDb or Wikidata id is on a film and a
 * series alike. Only for the kinds that carry an id – a name read out of an
 * address is a search, and the search page runs that.
 */
export async function resolveTitleLink(link: TitleLink): Promise<MediaItem[]> {
  switch (link.kind) {
    case "title":
      try {
        return [await titleCard(link.mediaType, link.id)];
      } catch (error) {
        // An id TMDB does not have is an answer – "no such title" – not a
        // failure to offer a retry for.
        if (error instanceof Error && /^TMDB API error: 404\b/.test(error.message)) return [];
        throw error;
      }
    case "external":
      return findByExternalId(link.externalSource, link.externalId);
    case "wikipedia": {
      const item = await wikidataItem(link.lang, link.article);
      return item ? findByExternalId("wikidata_id", item) : [];
    }
    default:
      return [];
  }
}
