"use client";

import { catalogGenreSlug } from "@/lib/genre-catalog";
import { Suspense } from "react";
import Image from "next/image";
import Link from "@/i18n/Link";
import { useSearchParams } from "next/navigation";
import { StarIcon } from "@/components/icons";
import { tmdbApi } from "@/lib/tmdb";
import { GenreTags } from "@/components/GenreTags";
import { MovieCast } from "@/components/movie/MovieCast";
import { SimilarMovies } from "@/components/movie/SimilarMovies";
import { WhereToWatch } from "@/components/WhereToWatch";
import { MovieDetails } from "@/components/movie/MovieDetails";
import { MovieTrailerButton } from "@/components/movie/MovieTrailerButton";
import { MovieCollection } from "@/components/movie/MovieCollection";
import { DetailPageWatchlistButton } from "@/components/DetailPageWatchlistButton";
import { DetailPageWatchedButton } from "@/components/DetailPageWatchedButton";
import { AddToListButton } from "@/components/AddToListButton";
import { LanguageSupport } from "@/components/LanguageSupport";
import { StructuredData } from "@/components/StructuredData";
import { MediaBreadcrumbs } from "@/components/Breadcrumbs";
import { MediaKeywords } from "@/components/MediaKeywords";
import { TitleAnswers } from "@/components/TitleAnswers";
import { MediaFullCrew } from "@/components/MediaFullCrew";
import { MediaReviews } from "@/components/MediaReviews";
import { WikipediaInsights } from "@/components/WikipediaInsights";
import { MediaRatingPanel } from "@/components/MediaRatingPanel";
import { MediaGallery } from "@/components/MediaGallery";
import { MediaVideos } from "@/components/MediaVideos";
import { MediaDetailSkeleton } from "@/components/skeletons";
import { ShareButton } from "@/components/ShareButton";
import { UserRating } from "@/components/UserRating";
import { TitleJournal } from "@/components/TitleJournal";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { NotFoundNotice, isNotFoundError } from "@/components/NotFoundNotice";
import { SnapshotRefreshNotice } from "@/components/SnapshotRefreshNotice";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useCanonicalUrl } from "@/hooks/useCanonicalUrl";
import { useSettings } from "@/hooks/useSettings";
import { useLocalDay } from "@/hooks/useLocalDay";
import { findYouTubeTrailer } from "@/hooks/useVideoOverlay";
import { getMovieWikipediaContent } from "@/lib/wikipedia";
import { cn, extractIdFromSlug, createSlug } from "@/lib/utils";
import {
  MOVIE_APPENDED_SECTIONS,
  likeResults,
  moviePageTitle,
  snapshotRegion,
} from "@/lib/title-details";
import type { MovieDetails as MovieDetailsData } from "@/types/tmdb";
import { releaseYear } from "@/lib/dates";
import { resolveRegionProviders } from "@/lib/media-converters";
import { resolveMovieCertification } from "@/lib/media-certification";
import { getRegionCode, getRegionName } from "@/lib/region";
import {
  absoluteLocalizedUrl,
  absoluteMediaUrl,
  absolutePrerenderedUrl,
  genreHref,
  likeHref,
  personHref,
} from "@/lib/routes";
import { crewJobLabel } from "@/lib/person-credits";
import { movieAnswers } from "@/lib/title-answers";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatNumber, formatRating } from "@/i18n/format";
import type { Locale } from "@/i18n/locale";

function formatRuntime(minutes: number | null, locale: Locale): string {
  if (locale === "cs") {
    if (!minutes) return "Délka neznámá";
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours} h ${mins} min` : `${mins} min`;
  }
  if (!minutes) return "Unknown runtime";
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
}

/**
 * The title's display size, stepped down for long names so a title like
 * "Dr. Strangelove or: How I Learned to Stop Worrying and Love the Bomb" still
 * sits beside its poster on a phone rather than running a dozen lines.
 */
function titleSize(title: string): string {
  if (title.length > 48) return "text-[1.75rem] sm:text-4xl lg:text-5xl";
  if (title.length > 24) return "text-[2.125rem] sm:text-5xl lg:text-6xl";
  return "text-[2.5rem] sm:text-6xl lg:text-7xl";
}

/**
 * The meta line's facts, a dot before each. The row is pulled left by one
 * dot's width inside a clipping wrapper, so the dot that starts each line –
 * the first fact's, and any after a wrap – falls outside and no line starts or
 * ends with a stray dot, however the facts wrap on a phone.
 */
const META_ROW =
  "-ml-6 flex flex-wrap items-center gap-y-2 text-[0.9375rem] text-fg-muted " +
  "*:relative *:pl-6 *:before:absolute *:before:top-1/2 *:before:left-2.5 *:before:size-1 " +
  "*:before:-translate-y-1/2 *:before:rounded-full *:before:bg-fg-subtle *:before:content-['']";

/**
 * The age rating at a glance, beside the year and runtime.
 *
 * Drawn from an attribute rather than written as text, and hidden from
 * assistive technology: the facts panel names the same rating together with
 * the country it applies to, and that is the copy the page's text keeps –
 * this is only its echo in the header.
 */
function CertificationBadge({ rating }: { rating: string }) {
  return (
    <span
      className="tag h-6 px-2 text-xs text-fg ring-1 ring-inset ring-line-strong before:content-[attr(data-rating)]"
      data-rating={rating}
      aria-hidden="true"
    />
  );
}

const CREW_LABEL = "text-xs font-semibold uppercase tracking-[0.14em] text-fg-subtle";
const CREW_LINK = "rounded font-medium text-fg transition-colors hover:text-accent";

/**
 * A film, at either of its two addresses.
 *
 * `/movie/fight-club-550` is one of the films the build prerendered: the route
 * passes the slug and the build's snapshot of the film, so the whole page is in
 * the HTML and the browser starts from it. `/movie?id=fight-club-550` is every
 * other film: `useSearchParams` reads the id, which is why that body sits behind
 * a Suspense boundary – during the prerender there is no query string to read,
 * so the skeleton is what gets built into its HTML.
 */
export function MovieContent({
  slug,
  snapshot = null,
}: {
  slug?: string;
  snapshot?: MovieDetailsData | null;
} = {}) {
  const t = useT();
  if (slug !== undefined) return <MovieDetail slug={slug} snapshot={snapshot} prerendered />;

  return (
    <Suspense fallback={<MediaDetailSkeleton heading={t("Movie details", "Detail filmu")} />}>
      <MovieDetailFromQuery />
    </Suspense>
  );
}

function MovieDetailFromQuery() {
  const searchParams = useSearchParams();
  return <MovieDetail slug={searchParams.get("id") ?? ""} snapshot={null} />;
}

function MovieDetail({
  slug,
  snapshot,
  prerendered = false,
}: {
  slug: string;
  snapshot: MovieDetailsData | null;
  /** The route's own page, written under `slug`, rather than the query page. */
  prerendered?: boolean;
}) {
  const id = extractIdFromSlug(slug);
  const locale = useLocale();
  const t = useT();
  const { region } = useSettings();
  // The day the providers below were read: the snapshot's own date while the
  // page shows the build's copy, today once the browser has loaded its own.
  const today = useLocalDay();

  const { data, isLoading, error, reload, refreshError, isRetrying } = useAsyncData(
    async () => (id ? tmdbApi.getMovieDetails(id, MOVIE_APPENDED_SECTIONS) : null),
    [id],
    snapshot,
  );

  // A second, slower source that must not hold up the page: the film renders as
  // soon as TMDB answers, and the Wikipedia section appears when it appears.
  // Found through the film's Wikidata id rather than a search for its title:
  // the search trusted its first hit, so a remake, a namesake, or a film with
  // no English article at all could be shown another film's article as its own.
  const { data: wikiContent } = useAsyncData(
    async () =>
      data ? getMovieWikipediaContent(data.external_ids?.wikidata_id) : null,
    [data?.id, data?.external_ids?.wikidata_id],
  );

  // Where this film's page is. The prerendered page is at the slug it was built
  // under, whatever TMDB calls the film now: a published page keeps its first
  // slug for good (`scripts/published-titles.mjs`), and the slug of a new name
  // the bundle did not know would be the `noindex` query page – as canonical,
  // in the structured data and in the share link. Any other film is wherever
  // `routes.ts` sends its name.
  const canonicalSlugOf = (movie: MovieDetailsData) =>
    prerendered ? slug : createSlug(movie.title, movie.id);
  const canonicalUrlOf = (movie: MovieDetailsData) =>
    prerendered
      ? absolutePrerenderedUrl("movie", slug, locale)
      : absoluteMediaUrl("movie", canonicalSlugOf(movie), locale);

  useDocumentTitle(
    data ? moviePageTitle(data, locale) : null,
  );
  useCanonicalUrl(data ? canonicalUrlOf(data) : null);

  if (isLoading) return <MediaDetailSkeleton heading={t("Movie details", "Detail filmu")} />;

  // A miss and a failure are different pages. TMDB answering 404 means the
  // title is not there; TMDB not answering – a rate limit, a timeout, an
  // outage – means it may well be, and deserves a "try again" rather than a
  // "does not exist".
  if (error && !isNotFoundError(error)) {
    return (
      <LoadFailureNotice
        title={t("Could not load this film", "Film se nepodařilo načíst")}
        description={t(
          "TMDB did not answer. It may be a connection problem, or the service may be busy – the film is probably still there.",
          "TMDB neodpovídá. Může jít o potíže s připojením, nebo je služba přetížená – film tam nejspíš pořád je.",
        )}
        onRetry={reload}
      />
    );
  }

  // A 404 behind the build's snapshot is an answer too: the film has left TMDB
  // since the build. Any other failure leaves the snapshot readable, with a
  // retry beside it (below).
  if (!data || isNotFoundError(refreshError)) {
    return (
      <NotFoundNotice
        title={t("Movie not found", "Film nenalezen")}
        description={t(
          "We could not find that film. It may have been removed from TMDB, or the link may be incomplete.",
          "Tento film jsme nenašli. Možná byl z TMDB odstraněn, nebo je odkaz neúplný.",
        )}
        backHref="/movies"
        backLabel={t("Browse movies", "Procházet filmy")}
      />
    );
  }

  const details = data;
  const credits = details.credits || { cast: [], crew: [] };
  const videos = details.videos || { results: [] };
  // Recommendations first, similar titles after – one list, see `likeResults`.
  const similar = likeResults(details);
  const translations = details.translations || {
    id: details.id,
    translations: [],
  };

  // Resolved from the already-appended watch/providers payload, so the "Where to
  // Watch" section costs no request of its own – and follows the region setting
  // without refetching, because every region is already in the payload.
  //
  // A build's snapshot carries one region's providers (`snapshotRegion` – the
  // page's own language's default region, so a Czech page's snapshot knows CZ),
  // so for a visitor anywhere else it says nothing yet – which is not the same
  // as saying the title is unavailable there, and must not be shown as that.
  const providersKnown =
    details.snapshot_date === undefined ||
    getRegionCode(region) === snapshotRegion(locale);
  const watchProviders = providersKnown
    ? resolveRegionProviders(details["watch/providers"], getRegionCode(region))
    : null;

  const trailer = findYouTubeTrailer(videos.results);

  const director = credits.crew.find(
    (member: { job: string }) => member.job === "Director",
  );
  const writers = Array.from(
    new Map(
      credits.crew
        .filter(
          (member: { job: string }) =>
            member.job === "Writer" ||
            member.job === "Screenplay" ||
            member.job === "Story",
        )
        .map((m: { id: number; name: string; job: string }) => [m.id, m]),
    ).values(),
  );

  const certification = resolveMovieCertification(
    details.release_dates,
    getRegionCode(region),
  );

  const canonicalSlug = canonicalSlugOf(details);
  const pageUrl = canonicalUrlOf(details);

  const breadcrumbItems = [
    { name: t("Home", "Domů"), url: absoluteLocalizedUrl("/", locale) },
    { name: t("Movies", "Filmy"), url: absoluteLocalizedUrl("/movies", locale) },
  ];

  if (details.genres && details.genres.length > 0) {
    const primaryGenre = details.genres[0];
    breadcrumbItems.push({
      name: primaryGenre.name,
      url: absoluteLocalizedUrl(
        genreHref("movie", catalogGenreSlug("movie", primaryGenre)),
        locale,
      ),
    });
  }

  breadcrumbItems.push({ name: details.title, url: pageUrl });

  return (
    <div>
      <StructuredData
        type="Movie"
        data={{
          url: pageUrl,
          title: details.title,
          overview: details.overview,
          poster_path: details.poster_path || undefined,
          release_date: details.release_date,
          genres: details.genres,
          runtime: details.runtime || undefined,
          vote_average: details.vote_average,
          vote_count: details.vote_count,
          credits,
          production_companies: details.production_companies,
          production_countries: details.production_countries,
          keywords: details.keywords?.keywords?.map((k) => k.name),
          sameAs: details.imdb_id
            ? `https://www.imdb.com/title/${details.imdb_id}/`
            : undefined,
          trailer: trailer ?? undefined,
          contentRating: certification?.rating,
          inLanguage: details.spoken_languages?.[0]?.english_name || undefined,
        }}
        locale={locale}
      />
      <StructuredData
        type="BreadcrumbList"
        data={{ breadcrumbItems }}
        locale={locale}
      />

      {/* Title header: the backdrop runs up under the see-through fixed
          header (`-mt-16`), with the poster beside the title block. Only the
          backdrop clips its overflow – the list and share menus in the action
          row open downwards, past the header's edge. */}
      <div className="relative -mt-16">
        {details.backdrop_path && (
          // On a phone the picture covers the top of the header only and fades
          // into the page; from `md` up it fills the whole header.
          <div className="grain absolute inset-x-0 top-0 h-[34rem] overflow-hidden sm:h-[38rem] md:inset-y-0 md:h-auto">
            <Image
              src={tmdbApi.getImageUrl(details.backdrop_path, "w1280")}
              alt={details.title}
              fill
              className="animate-hero-zoom object-cover object-[center_20%]"
              loading="eager"
              fetchPriority="high"
            />
            {/* Left fade for the text, bottom fade into the page, a top wash
                for the header that floats over it. */}
            <div className="absolute inset-0 hidden bg-linear-to-r from-canvas via-canvas/70 to-canvas/0 md:block lg:w-3/4" />
            <div className="absolute inset-x-0 bottom-0 h-[85%] bg-linear-to-t from-canvas via-canvas/80 to-canvas/0 md:h-2/3" />
            <div className="absolute inset-x-0 top-0 h-56 bg-linear-to-b from-canvas/90 via-canvas/50 to-canvas/0" />
          </div>
        )}

        <div className="page-container relative pb-12 pt-24 sm:pb-16 sm:pt-28">
          {/* Breadcrumbs */}
          <MediaBreadcrumbs
            mediaType="movie"
            title={details.title}
            genres={details.genres}
          />
          {refreshError != null && (
            <SnapshotRefreshNotice
              className="mt-5 max-w-3xl"
              message={t(
                "Showing a saved copy of this film – the latest details could not be loaded.",
                "Zobrazujeme uloženou kopii filmu – aktuální údaje se nepodařilo načíst.",
              )}
              onRetry={reload}
              isRetrying={isRetrying}
            />
          )}

          {/* Poster beside the title on every screen; on a phone the rest of
              the block runs full width underneath them, from `md` up it stays
              in the title's column, at the foot of the poster. */}
          <div
            className={cn(
              "mt-8 grid items-end gap-x-5 gap-y-7 sm:mt-10 sm:gap-x-7 md:gap-x-10 md:gap-y-6 lg:gap-x-14",
              details.poster_path &&
                "grid-cols-[6.5rem_minmax(0,1fr)] sm:grid-cols-[9rem_minmax(0,1fr)] md:grid-cols-[14rem_minmax(0,1fr)] md:grid-rows-[1fr_auto] lg:grid-cols-[17rem_minmax(0,1fr)]",
            )}
          >
            {/* Poster */}
            {details.poster_path && (
              <div className="animate-fade-up md:row-span-2 md:self-start">
                <div className="relative aspect-2/3 w-full overflow-hidden rounded-xl bg-surface-2 shadow-[0_30px_60px_-24px_rgb(0_0_0/0.9)] ring-1 ring-white/10 sm:rounded-2xl">
                  <Image
                    src={tmdbApi.getImageUrl(details.poster_path, "w500")}
                    alt={details.title}
                    fill
                    className="object-cover"
                    loading="eager"
                  />
                </div>
              </div>
            )}

            {/* Title and tagline */}
            <div className="min-w-0 animate-fade-up">
              <h1
                className={cn(
                  "heading-display text-fg drop-shadow-[0_2px_24px_rgb(0_0_0/0.5)]",
                  titleSize(details.title),
                )}
              >
                {details.title}
              </h1>
              {details.tagline && (
                <p className="mt-3 font-display text-xl italic leading-snug text-fg-muted sm:mt-4 sm:text-2xl">
                  {details.tagline}
                </p>
              )}
            </div>

            {/* Movie Info */}
            <div
              className={cn(
                "min-w-0 animate-fade-up self-start",
                details.poster_path && "col-span-2 md:col-span-1 md:col-start-2",
              )}
            >
              <div className="overflow-hidden">
                <div className={META_ROW}>
                  <span className="tabular">
                    {releaseYear(details.release_date) ?? t("N/A", "neuvedeno")}
                  </span>
                  <span className="tabular">{formatRuntime(details.runtime, locale)}</span>
                  {certification && (
                    <span>
                      <CertificationBadge rating={certification.rating} />
                    </span>
                  )}
                  <div className="flex items-center gap-1.5">
                    <StarIcon className="size-4 fill-accent text-accent" aria-hidden="true" />
                    <span className="tabular font-semibold text-fg">
                      {details.vote_average != null &&
                        formatRating(details.vote_average, locale)}
                    </span>
                    <span className="tabular text-fg-subtle">
                      ({formatNumber(details.vote_count, locale)}{" "}
                      {t("ratings", "hodnocení")})
                    </span>
                  </div>
                </div>
              </div>

              <GenreTags genres={details.genres} variant="detail" className="mt-5" />

              {details.overview && (
                <div className="mt-6 max-w-3xl">
                  <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-fg-subtle">
                    {t("Overview", "Obsah")}
                  </h2>
                  <p className="text-base leading-relaxed text-fg-muted sm:text-[1.0625rem]">
                    {details.overview}
                  </p>
                </div>
              )}

              {/* Key Crew – Links like the cast's. A plain <a> here was a full
                  document load in the static export: the app booted again
                  and the in-memory TMDB cache went with it. */}
              {(director || writers.length > 0) && (
                <div className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
                  {director && (
                    <div>
                      <h3 className={CREW_LABEL}>
                        {crewJobLabel("Director", locale)}
                      </h3>
                      <Link
                        href={personHref(createSlug(director.name, director.id))}
                        prefetch={false}
                        className={cn(CREW_LINK, "mt-1 block w-fit")}
                      >
                        {director.name}
                      </Link>
                    </div>
                  )}
                  {writers.length > 0 && (
                    <div className="min-w-0">
                      <h3 className={CREW_LABEL}>{t("Writers", "Scénář")}</h3>
                      <p className="mt-1 text-fg-subtle">
                        {writers.map(
                          (w: { id: number; name: string }, i: number) => (
                            <span key={w.id}>
                              {i > 0 && ", "}
                              <Link
                                href={personHref(createSlug(w.name, w.id))}
                                prefetch={false}
                                className={CREW_LINK}
                              >
                                {w.name}
                              </Link>
                            </span>
                          ),
                        )}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Action Buttons. `*:mt-0` keeps every control on one line
                  whatever spacing of its own it was drawn with. */}
              <div className="mt-8 flex flex-wrap items-center gap-3 *:mt-0">
                <MovieTrailerButton trailer={trailer} />
                <DetailPageWatchlistButton
                  id={details.id}
                  title={details.title}
                  posterPath={details.poster_path}
                  releaseDate={details.release_date}
                  voteAverage={details.vote_average}
                  mediaType="movie"
                />
                <DetailPageWatchedButton
                  id={details.id}
                  title={details.title}
                  posterPath={details.poster_path}
                  releaseDate={details.release_date}
                  voteAverage={details.vote_average}
                  mediaType="movie"
                />
                <AddToListButton
                  item={{
                    id: details.id,
                    mediaType: "movie",
                    title: details.title,
                    posterPath: details.poster_path,
                  }}
                />
                <ShareButton title={details.title} url={pageUrl} />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="page-container flex flex-col gap-16 pt-4 sm:gap-20 sm:pt-6">
        <div className="grid gap-16 sm:gap-20 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-10 xl:grid-cols-[minmax(0,1fr)_21rem] xl:gap-14">
          {/* Sections stack on the column's gap; `*:my-0` keeps one section's
              own margins from doubling it. */}
          <div className="flex min-w-0 flex-col gap-16 sm:gap-20 *:my-0">
            <WhereToWatch
              providers={watchProviders}
              title={details.title}
              regionName={getRegionName(region, locale)}
              checkedOn={details.snapshot_date ?? today}
            />
            <MovieCast credits={credits} />
            <MediaFullCrew credits={credits} />
            <TitleAnswers answers={movieAnswers(details, locale, details.snapshot_date ?? today)} />
            <MediaKeywords keywords={details.keywords?.keywords ?? []} />
            <MediaVideos videos={videos.results} />
            <MediaReviews reviews={details.reviews} />
            {wikiContent && <WikipediaInsights content={wikiContent} />}
            <MediaGallery
              backdrops={details.images?.backdrops ?? []}
              posters={details.images?.posters ?? []}
              title={details.title}
            />
            {details.belongs_to_collection && (
              <MovieCollection collection={details.belongs_to_collection} />
            )}
          </div>

          {/* Sidebar */}
          <div className="flex min-w-0 flex-col gap-5 *:my-0">
            <MediaRatingPanel
              voteAverage={details.vote_average}
              voteCount={details.vote_count}
              reviews={details.reviews}
            />
            {/* Directly under the audience score, so "what everyone thought" and
                "what I thought" read as one thing. */}
            <div className="panel p-5">
              <UserRating
                item={{
                  id: details.id,
                  title: details.title,
                  poster_path: details.poster_path,
                  backdrop_path: details.backdrop_path,
                  overview: details.overview,
                  release_date: details.release_date,
                  vote_average: details.vote_average,
                  vote_count: details.vote_count,
                  genre_ids: details.genres?.map((genre) => genre.id) ?? [],
                  media_type: "movie",
                }}
              />
            </div>
            <TitleJournal id={details.id} mediaType="movie" title={details.title} />
            <MovieDetails
              details={details}
              certification={certification?.rating}
              certificationRegion={certification?.region}
            />
            <LanguageSupport translations={translations} />
          </div>
        </div>

        {/* Full width below both columns: a grid of titles reads better at
            the page's width than squeezed beside the side column. */}
        <SimilarMovies
          similar={similar}
          title={details.title}
          // Each language has its own list of "like" pages – Czech's is
          // its own, smaller one – so the link is looked up in the page's.
          allHref={likeHref("movie", canonicalSlug, locale)}
        />
      </div>
    </div>
  );
}
