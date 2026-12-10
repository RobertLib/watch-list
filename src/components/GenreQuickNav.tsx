import Link from "@/i18n/Link";
import { Clapperboard, Tv } from "lucide-react";
import { GenreIcon } from "@/components/GenresContent";
import { genreHref } from "@/lib/routes";
import { findGenreById, genreName, genreSlug } from "@/lib/genre-catalog";
import type { Genre, MediaType } from "@/types/tmdb";
import { t, type Locale } from "@/i18n/locale";

// Most-popular genres to show (movie IDs)
const FEATURED_MOVIE_GENRE_IDS = [28, 35, 18, 27, 878, 53, 80, 10749];
// Most-popular genres to show (TV IDs)
const FEATURED_TV_GENRE_IDS = [18, 35, 10759, 80, 10765, 9648];

function featured(mediaType: MediaType, ids: number[]): Genre[] {
  return ids
    .map((id) => findGenreById(mediaType, id))
    .filter((g): g is Genre => g !== undefined);
}

interface GenreChipProps {
  genre: Genre;
  type: MediaType;
  locale: Locale;
}

function GenreChip({ genre, type, locale }: GenreChipProps) {
  const href = genreHref(type, genreSlug(genre));

  return (
    <Link
      href={href}
      prefetch={false}
      className="group chip h-10 gap-2 pl-3 pr-4"
    >
      <GenreIcon
        genreId={genre.id}
        className="size-4 text-fg-subtle transition-colors group-hover:text-accent"
      />
      {genreName(genre, locale)}
    </Link>
  );
}

/**
 * A shortcut row of the genres people actually browse.
 *
 * Read from `genre-catalog.ts`, so the row is in the home page's prerendered
 * HTML – links a crawler follows into the genre pages – instead of appearing
 * once a request for the genre lists has answered.
 *
 * A Server Component, so the page says which language it is in: `locale`.
 */
export function GenreQuickNav({ locale = "en" }: { locale?: Locale }) {
  const featuredMovieGenres = featured("movie", FEATURED_MOVIE_GENRE_IDS);
  const featuredTVGenres = featured("tv", FEATURED_TV_GENRE_IDS);

  return (
    <section aria-labelledby="genres-nav-heading">
      <div className="mb-5 flex items-end justify-between gap-4 sm:mb-6">
        <h2 id="genres-nav-heading" className="section-title">
          {t(locale, "Browse by Genre", "Procházet podle žánru")}
        </h2>
        <Link
          href="/genres"
          prefetch={false}
          className="btn btn-ghost btn-sm -mr-2 shrink-0"
        >
          {t(locale, "All genres →", "Všechny žánry →")}
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {featuredMovieGenres.length > 0 && (
          <div className="panel p-5 sm:p-6">
            <p className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-fg-subtle">
              <Clapperboard className="size-4" aria-hidden="true" />
              {t(locale, "Movies", "Filmy")}
            </p>
            <div className="flex flex-wrap gap-2">
              {featuredMovieGenres.map((genre) => (
                <GenreChip
                  key={`movie-${genre.id}`}
                  genre={genre}
                  type="movie"
                  locale={locale}
                />
              ))}
            </div>
          </div>
        )}

        {featuredTVGenres.length > 0 && (
          <div className="panel p-5 sm:p-6">
            <p className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-fg-subtle">
              <Tv className="size-4" aria-hidden="true" />
              {t(locale, "TV Shows", "Seriály")}
            </p>
            <div className="flex flex-wrap gap-2">
              {featuredTVGenres.map((genre) => (
                <GenreChip
                  key={`tv-${genre.id}`}
                  genre={genre}
                  type="tv"
                  locale={locale}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
