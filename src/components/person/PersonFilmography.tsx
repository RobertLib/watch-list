"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "@/i18n/Link";
import { Tv, Film, ChevronDown } from "lucide-react";
import { StarIcon } from "@/components/icons";
import { getImageUrl } from "@/lib/tmdb-image";
import { releaseYear } from "@/lib/dates";
import { createSlug } from "@/lib/utils";
import { creditRoleLabel, type PersonMovieWork, type PersonTVWork } from "@/lib/person-credits";
import { movieHref, tvHref } from "@/lib/routes";
import { useLocalDay } from "@/hooks/useLocalDay";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount, pluralForm, type PluralForms, formatRating } from "@/i18n/format";
import type { Locale } from "@/i18n/locale";

interface PersonFilmographyProps {
  movieCredits: PersonMovieWork[];
  tvCredits: PersonTVWork[];
}

type Tab = "all" | "movies" | "tv";
type SortKey = "year" | "rating" | "popularity";

// Zero rather than null: this only feeds the sort comparator, where an undated
// credit sorting to the bottom is exactly what is wanted.
function getYear(date: string | null | undefined): number {
  return releaseYear(date) ?? 0;
}

const INITIAL_SHOW = 10;

// One look for every credit row, films and series alike. The focus outline is
// drawn inside the row: the panel around the rows clips anything outside it.
const ROW_CLASS =
  "group flex items-center gap-3 px-3 py-2.5 transition-colors duration-200 hover:bg-white/[0.03] focus-visible:-outline-offset-2 sm:gap-4 sm:px-4";
const YEAR_CLASS = "tabular w-12 shrink-0 text-sm text-fg-subtle";
const THUMB_CLASS =
  "relative h-15 w-10 shrink-0 overflow-hidden rounded-md bg-surface-2 ring-1 ring-white/[0.06]";
const TITLE_CLASS =
  "truncate text-[0.9375rem] font-medium leading-snug text-fg transition-colors group-hover:text-accent";
const ROLE_CLASS = "mt-0.5 truncate text-[0.8125rem] text-fg-subtle";
const RATING_CLASS =
  "tabular flex shrink-0 items-center gap-1 text-[0.8125rem] font-semibold text-fg-muted";

const MOVIES: PluralForms = {
  en: ["movie", "movies"],
  cs: ["film", "filmy", "filmů"],
};
const TV_SHOWS: PluralForms = {
  en: ["TV show", "TV shows"],
  cs: ["seriál", "seriály", "seriálů"],
};
const EPISODES: PluralForms = {
  en: ["ep.", "ep."],
  cs: ["epizoda", "epizody", "epizod"],
};

/**
 * "Zobrazit všech 24 filmů" – Czech agrees "all" with the count as well as the
 * noun ("všechny 3 filmy"). English keeps the sentence it has always had.
 */
function showAllLabel(
  count: number,
  english: string,
  forms: PluralForms,
  locale: Locale,
): string {
  if (locale !== "cs") return english;
  const all = pluralForm(count, locale, {
    en: ["", "all "],
    cs: ["", "všechny ", "všech "],
  });
  return `Zobrazit ${all}${formatCount(count, locale, forms)}`;
}

export function PersonFilmography({
  movieCredits,
  tvCredits,
}: PersonFilmographyProps) {
  const [tab, setTab] = useState<Tab>("all");
  const [sort, setSort] = useState<SortKey>("year");
  const [showAllMovies, setShowAllMovies] = useState(false);
  const [showAllTV, setShowAllTV] = useState(false);
  const today = useLocalDay();
  const locale = useLocale();
  const t = useT();

  const movies = [...movieCredits].sort((a, b) => {
    if (sort === "year")
      return getYear(b.release_date) - getYear(a.release_date);
    if (sort === "rating") return b.vote_average - a.vote_average;
    return b.popularity - a.popularity;
  });

  const tvShows = [...tvCredits].sort((a, b) => {
    if (sort === "year")
      return getYear(b.first_air_date) - getYear(a.first_air_date);
    if (sort === "rating") return b.vote_average - a.vote_average;
    return b.popularity - a.popularity;
  });

  const currentYear = releaseYear(today);

  const visibleMovies = showAllMovies ? movies : movies.slice(0, INITIAL_SHOW);
  const visibleTV = showAllTV ? tvShows : tvShows.slice(0, INITIAL_SHOW);

  const showMovies = tab === "all" || tab === "movies";
  const showTV = tab === "all" || tab === "tv";

  return (
    <section>
      {/* Header row: media filters and sort */}
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4 sm:mb-6">
        <h2 className="section-title">{t("Filmography", "Filmografie")}</h2>
        <div className="flex flex-wrap items-center gap-2">
          {/* Media filter buttons */}
          <div
            className="inline-flex rounded-full bg-white/[0.05] p-1 ring-1 ring-inset ring-line"
            role="group"
            aria-label={t("Filter filmography by media type", "Filtrovat filmografii podle typu")}
          >
            {(
              [
                { key: "all", label: t("All", "Vše") },
                { key: "movies", label: `${t("Movies", "Filmy")} (${movies.length})` },
                { key: "tv", label: `${t("TV", "Seriály")} (${tvShows.length})` },
              ] as { key: Tab; label: string }[]
            ).map((option) => (
              <button
                key={option.key}
                type="button"
                aria-pressed={tab === option.key}
                onClick={() => setTab(option.key)}
                className={`tabular h-9 rounded-full px-3.5 text-sm font-medium transition-[background-color,color,box-shadow] duration-200 sm:px-4 ${
                  tab === option.key
                    ? "bg-surface-3 text-fg shadow-[0_1px_2px_rgb(0_0_0/0.4),inset_0_1px_0_rgb(255_255_255/0.06)]"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          {/* Sort */}
          <select
            aria-label={t("Sort filmography", "Řadit filmografii")}
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="field h-11 w-auto rounded-full pl-4 text-sm font-medium"
          >
            <option value="year">{t("By Year", "Podle roku")}</option>
            <option value="rating">{t("By Rating", "Podle hodnocení")}</option>
            <option value="popularity">
              {t("By Popularity", "Podle popularity")}
            </option>
          </select>
        </div>
      </div>

      {/* Movies list */}
      {showMovies && movies.length > 0 && (
        <div className={showTV && tvShows.length > 0 ? "mb-10" : undefined}>
          {tab === "all" && (
            <h3 className="mb-3 flex items-center gap-2 text-lg font-semibold text-fg">
              <Film className="size-[18px] text-fg-subtle" aria-hidden="true" /> {t("Movies", "Filmy")}
            </h3>
          )}
          <div className="panel divide-y divide-line overflow-hidden">
            {visibleMovies.map((movie) => {
              const year = getYear(movie.release_date);
              const isCurrent = year === currentYear;
              const isUpcoming =
                today && movie.release_date && movie.release_date > today;
              const roleLabel = creditRoleLabel(movie, locale);
              return (
                <Link
                  key={movie.id}
                  href={movieHref(createSlug(movie.title, movie.id))}
                  prefetch={false}
                  className={ROW_CLASS}
                >
                  {/* Year */}
                  <span className={YEAR_CLASS}>
                    {isUpcoming ? (
                      <span className="tag bg-info-soft text-info">
                        {t("Soon", "Brzy")}
                      </span>
                    ) : isCurrent ? (
                      <span className="font-semibold text-fg">
                        {year}
                      </span>
                    ) : (
                      year || "—"
                    )}
                  </span>
                  {/* Poster thumbnail – 40px wide, so w92 covers it at 2x.
                      A long filmography is a hundred of these. */}
                  <div className={THUMB_CLASS}>
                    <Image
                      src={getImageUrl(movie.poster_path, "w92")}
                      alt={movie.title}
                      fill
                      className="object-cover"
                      loading="lazy"
                    />
                  </div>
                  {/* Title + character */}
                  <div className="min-w-0 flex-1">
                    <p className={TITLE_CLASS}>
                      {movie.title}
                    </p>
                    {roleLabel && (
                      <p className={ROLE_CLASS}>
                        {roleLabel}
                      </p>
                    )}
                  </div>
                  {/* Rating */}
                  {movie.vote_average > 0 && (
                    <span className={RATING_CLASS}>
                      <StarIcon className="size-3.5 fill-accent text-accent" aria-hidden="true" />
                      {formatRating(movie.vote_average, locale)}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
          {movies.length > INITIAL_SHOW && (
            <button
              type="button"
              onClick={() => setShowAllMovies(!showAllMovies)}
              className="btn btn-secondary btn-sm mt-4"
            >
              <ChevronDown
                className={`size-4 transition-transform duration-300 ${showAllMovies ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
              {showAllMovies
                ? t("Show fewer movies", "Zobrazit méně filmů")
                : showAllLabel(
                    movies.length,
                    `Show all ${movies.length} movies`,
                    MOVIES,
                    locale,
                  )}
            </button>
          )}
        </div>
      )}

      {/* TV list */}
      {showTV && tvShows.length > 0 && (
        <div>
          {tab === "all" && (
            <h3 className="mb-3 flex items-center gap-2 text-lg font-semibold text-fg">
              <Tv className="size-[18px] text-fg-subtle" aria-hidden="true" /> {t("TV Shows", "Seriály")}
            </h3>
          )}
          <div className="panel divide-y divide-line overflow-hidden">
            {visibleTV.map((show) => {
              const year = getYear(show.first_air_date);
              const isCurrent = year === currentYear;
              const roleLabel = creditRoleLabel(show, locale);
              return (
                <Link
                  key={show.id}
                  href={tvHref(createSlug(show.name, show.id))}
                  prefetch={false}
                  className={ROW_CLASS}
                >
                  {/* Year */}
                  <span className={YEAR_CLASS}>
                    {isCurrent ? (
                      <span className="font-semibold text-fg">
                        {year}
                      </span>
                    ) : (
                      year || "—"
                    )}
                  </span>
                  {/* Poster thumbnail */}
                  <div className={THUMB_CLASS}>
                    <Image
                      src={getImageUrl(show.poster_path, "w92")}
                      alt={show.name}
                      fill
                      className="object-cover"
                      loading="lazy"
                    />
                  </div>
                  {/* Title + character + episodes */}
                  <div className="min-w-0 flex-1">
                    <p className={TITLE_CLASS}>
                      {show.name}
                    </p>
                    <p className={ROLE_CLASS}>
                      {roleLabel}
                      {roleLabel && show.episode_count ? " · " : ""}
                      {show.episode_count
                        ? locale === "cs"
                          ? formatCount(show.episode_count, locale, EPISODES)
                          : `${show.episode_count} ep.`
                        : ""}
                    </p>
                  </div>
                  {/* Rating */}
                  {show.vote_average > 0 && (
                    <span className={RATING_CLASS}>
                      <StarIcon className="size-3.5 fill-accent text-accent" aria-hidden="true" />
                      {formatRating(show.vote_average, locale)}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
          {tvShows.length > INITIAL_SHOW && (
            <button
              type="button"
              onClick={() => setShowAllTV(!showAllTV)}
              className="btn btn-secondary btn-sm mt-4"
            >
              <ChevronDown
                className={`size-4 transition-transform duration-300 ${showAllTV ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
              {showAllTV
                ? t("Show fewer TV shows", "Zobrazit méně seriálů")
                : showAllLabel(
                    tvShows.length,
                    `Show all ${tvShows.length} TV shows`,
                    TV_SHOWS,
                    locale,
                  )}
            </button>
          )}
        </div>
      )}

      {movies.length === 0 && tvShows.length === 0 && (
        <p className="rounded-2xl border border-dashed border-line px-6 py-12 text-center text-fg-subtle">
          {t("No credits available.", "Filmografie zatím není k dispozici.")}
        </p>
      )}
    </section>
  );
}
