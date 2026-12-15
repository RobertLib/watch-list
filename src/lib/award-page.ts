/**
 * An award's page as data: its winners, newest first, and its latest year's
 * nominees, each with where it streams in the page's own region – the US in
 * English, Czechia in Czech, like the answers on a title's page
 * (`title-answers.ts`). Read at build time (`getAwardSnapshot`); a winner that
 * has a home on Netflix today is what the page is for.
 */

import type { Locale } from "@/i18n/locale";
import { DEFAULT_REGION_FOR } from "@/i18n/locale";
import type { MediaType, MovieDetails, TVShowDetails } from "@/types/tmdb";
import { resolveRegionProviders } from "./media-converters";
import { foldedServiceNames } from "./title-answers";
import { landingPlatforms } from "./streaming-landing";
import { releaseYear } from "./dates";
import { createSlug } from "./utils";
import type { Award } from "./awards";

export interface AwardTitle {
  id: number;
  mediaType: MediaType;
  title: string;
  slug: string;
  year: number | null;
  /** `YYYY-MM-DD`, or "" – what a watchlist entry made from the row stores. */
  releaseDate: string;
  posterPath: string | null;
  voteAverage: number;
  /** Every service it streams on in the region, once each. */
  streaming: string[];
  /** Those of the tree's own services (`landingPlatforms`), by slug – what the page filters by. */
  platforms: string[];
  /** Whether it can be rented or bought there instead. */
  paid: boolean;
}

export interface AwardRow {
  year: number;
  winner: boolean;
  title: AwardTitle;
}

export interface AwardPageData {
  slug: string;
  /** Newest year first; a year's several winners in the order written. */
  winners: AwardRow[];
  /** The latest year's field: its winner (when there is one yet) and the rest. */
  nominees: AwardRow[];
  nomineeYear: number;
}

export function titleKey(mediaType: MediaType, id: number): string {
  return `${mediaType}:${id}`;
}

/** One title as the page shows it, from its details with `watch/providers`. */
export function awardTitle(
  mediaType: MediaType,
  details: MovieDetails | TVShowDetails,
  locale: Locale,
): AwardTitle {
  const name = "title" in details ? details.title : details.name;
  const releaseDate = ("release_date" in details ? details.release_date : details.first_air_date) ?? "";
  const { streaming, rent, buy } = resolveRegionProviders(
    details["watch/providers"],
    DEFAULT_REGION_FOR[locale],
  );
  const ids = new Set(streaming.map((provider) => provider.provider_id));
  const own = landingPlatforms(locale).filter((platform) =>
    [platform.id, ...(platform.alternateIds ?? [])].some((id) => ids.has(id)),
  );
  // The tree's own services first: "HBO Max, Lepsi TV", not the other way round.
  const isOwn = (provider: (typeof streaming)[number]) =>
    own.some((platform) => [platform.id, ...(platform.alternateIds ?? [])].includes(provider.provider_id));
  const ordered = [...streaming.filter(isOwn), ...streaming.filter((provider) => !isOwn(provider))];
  return {
    id: details.id,
    mediaType,
    title: name,
    slug: createSlug(name, details.id),
    year: releaseYear(releaseDate),
    releaseDate,
    posterPath: details.poster_path,
    voteAverage: details.vote_average,
    streaming: foldedServiceNames(ordered),
    platforms: own.map((platform) => platform.slug),
    paid: rent.length > 0 || buy.length > 0,
  };
}

/** Every title an award's page shows: its winners and its latest nominees. */
export function awardTitleKeys(award: Award): { mediaType: MediaType; id: number }[] {
  const all = [
    ...award.winners.map(({ mediaType, id }) => ({ mediaType, id })),
    ...award.nominees.ids.map((id) => ({ mediaType: award.mediaType, id })),
  ];
  const seen = new Set<string>();
  return all.filter(({ mediaType, id }) => {
    const key = titleKey(mediaType, id);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * The page, from the titles the build could read. One TMDB no longer has is
 * left out rather than failing the page – it is one row of a hundred.
 */
export function awardPage(award: Award, titles: ReadonlyMap<string, AwardTitle>): AwardPageData {
  const row = (year: number, winner: boolean, mediaType: MediaType, id: number): AwardRow[] => {
    const title = titles.get(titleKey(mediaType, id));
    return title ? [{ year, winner, title }] : [];
  };
  const winners = award.winners
    .map((winner, index) => ({ winner, index }))
    .sort((a, b) => b.winner.year - a.winner.year || a.index - b.index)
    .flatMap(({ winner }) => row(winner.year, true, winner.mediaType, winner.id));
  const nomineeYear = award.nominees.year;
  return {
    slug: award.slug,
    winners,
    nominees: [
      ...winners.filter((winner) => winner.year === nomineeYear),
      ...award.nominees.ids.flatMap((id) => row(nomineeYear, false, award.mediaType, id)),
    ],
    nomineeYear,
  };
}

/** How many of the winners – each title once – stream on a service in the region. */
export function streamingShare(page: AwardPageData): { streaming: number; total: number } {
  const titles = new Map(page.winners.map((row) => [titleKey(row.title.mediaType, row.title.id), row.title]));
  const all = [...titles.values()];
  return { streaming: all.filter((title) => title.streaming.length > 0).length, total: all.length };
}
