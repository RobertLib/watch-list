"use client";

import { Suspense } from "react";
import Image from "next/image";
import Link from "@/i18n/Link";
import { useSearchParams } from "next/navigation";
import { tmdbApi } from "@/lib/tmdb";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PersonBiography } from "@/components/person/PersonBiography";
import { PersonFilmography } from "@/components/person/PersonFilmography";
import { WikipediaInsights } from "@/components/WikipediaInsights";
import { StructuredData } from "@/components/StructuredData";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { NotFoundNotice, isNotFoundError } from "@/components/NotFoundNotice";
import { SnapshotRefreshNotice } from "@/components/SnapshotRefreshNotice";
import { PersonDetailSkeleton } from "@/components/skeletons";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useCanonicalUrl } from "@/hooks/useCanonicalUrl";
import { useLocalDay } from "@/hooks/useLocalDay";
import { getPersonWikipediaContent } from "@/lib/wikipedia";
import { extractIdFromSlug, createSlug } from "@/lib/utils";
import {
  loadPersonPage,
  personPageTitle,
  type PersonPageData,
} from "@/lib/title-details";
import { formatTmdbDate, releaseYear, yearsBetween } from "@/lib/dates";
import { personMovieWorks, personTVWorks } from "@/lib/person-credits";
import { departmentName } from "@/components/PersonGrid";
import {
  absoluteLocalizedUrl,
  absoluteMediaUrl,
  movieHref,
  personHref,
  tvHref,
} from "@/lib/routes";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount, pluralForm, formatRating } from "@/i18n/format";
import { t as translate, type Locale } from "@/i18n/locale";

function formatGender(gender: number, locale: Locale): string {
  switch (gender) {
    case 1:
      return translate(locale, "Female", "Žena");
    case 2:
      return translate(locale, "Male", "Muž");
    case 3:
      return translate(locale, "Non-binary", "Nebinární");
    default:
      return translate(locale, "Unknown", "Neuvedeno");
  }
}

function formatDate(dateStr: string | null, locale: Locale): string {
  return (
    formatTmdbDate(dateStr, undefined, locale) ??
    translate(locale, "Unknown", "Neznámé")
  );
}

/** "(42 years old)" / "(42 let)". */
function ageNote(age: string, locale: Locale): string {
  if (locale !== "cs") return `(${age} years old)`;
  const years = Number(age);
  return `(${age} ${pluralForm(years, locale, {
    en: ["year", "years"],
    cs: ["rok", "roky", "let"],
  })})`;
}

/** "(aged 42)" / "(ve věku 42 let)" – the age at death, in the genitive. */
function agedNote(age: string, locale: Locale): string {
  if (locale !== "cs") return `(aged ${age})`;
  return `(ve věku ${age} ${Number(age) === 1 ? "roku" : "let"})`;
}

/**
 * A living person's age needs today's date, and a prerendered page cannot have
 * it: the build's day and the visitor's are different days, and on a birthday
 * between them the two renders would disagree – a hydration mismatch. So the
 * age of someone alive waits for the browser's own day (`useLocalDay` is empty
 * until then); a lifespan needs no today, and is there from the start.
 */
function calculateAge(
  birthday: string | null,
  deathday: string | null,
  today: string,
): string | null {
  const age = deathday
    ? yearsBetween(birthday, deathday)
    : today
      ? yearsBetween(birthday, today)
      : null;

  return age === null ? null : String(age);
}

/**
 * One person's page, addressed like a title: a path with the build's snapshot
 * for the people it prerendered (`/person/tom-hanks-31`), `?id=` for everyone
 * else, because a static export has no route per person.
 */
export function PersonContent({
  slug,
  snapshot = null,
}: {
  slug?: string;
  snapshot?: PersonPageData | null;
} = {}) {
  const t = useT();
  if (slug !== undefined) return <PersonDetail slug={slug} snapshot={snapshot} />;

  return (
    <Suspense fallback={<PersonDetailSkeleton heading={t("Person", "Osobnost")} />}>
      <PersonDetailFromQuery />
    </Suspense>
  );
}

function PersonDetailFromQuery() {
  const searchParams = useSearchParams();
  return <PersonDetail slug={searchParams.get("id") ?? ""} snapshot={null} />;
}

function PersonDetail({
  slug,
  snapshot,
}: {
  slug: string;
  snapshot: PersonPageData | null;
}) {
  const id = extractIdFromSlug(slug);
  const locale = useLocale();
  const t = useT();
  const today = useLocalDay();

  const { data, isLoading, error, reload, refreshError, isRetrying } = useAsyncData(
    async () => (id ? loadPersonPage(id) : null),
    [id],
    snapshot,
  );

  // Second source, deliberately not awaited alongside the first: the page is
  // useful without it, and Wikipedia is the slower of the two.
  const { data: wikiContent } = useAsyncData(
    async () =>
      data
        ? getPersonWikipediaContent(
            data.details.external_ids?.wikidata_id,
          )
        : null,
    [data?.details.id],
  );

  useDocumentTitle(data ? personPageTitle(data.details, locale) : null);
  useCanonicalUrl(
    data
      ? absoluteLocalizedUrl(
          personHref(createSlug(data.details.name, data.details.id)),
          locale,
        )
      : null,
  );

  if (isLoading) return <PersonDetailSkeleton heading={t("Person", "Osobnost")} />;

  // A miss and a failure are different pages. TMDB answering 404 means the
  // title is not there; TMDB not answering – a rate limit, a timeout, an
  // outage – means it may well be, and deserves a "try again" rather than a
  // "does not exist".
  if (error && !isNotFoundError(error)) {
    return (
      <LoadFailureNotice
        title={t("Could not load this person", "Osobnost se nepodařilo načíst")}
        description={t(
          "TMDB did not answer. It may be a connection problem, or the service may be busy – the page is probably still there.",
          "TMDB neodpovídá. Může jít o potíže s připojením, nebo je služba přetížená – stránka tam nejspíš pořád je.",
        )}
        onRetry={reload}
      />
    );
  }

  // A 404 behind the build's snapshot is an answer too: the person has left
  // TMDB since the build. Any other failure leaves the snapshot readable, with
  // a retry beside it (below).
  if (!data || isNotFoundError(refreshError)) {
    return (
      <NotFoundNotice
        title={t("Person not found", "Osobnost nenalezena")}
        description={t(
          "We could not find that person. They may have been removed from TMDB, or the link may be incomplete.",
          "Tuto osobnost jsme nenašli. Možná byla z TMDB odstraněna, nebo je odkaz neúplný.",
        )}
        backHref="/people"
        backLabel={t("Browse people", "Procházet osobnosti")}
      />
    );
  }

  const { details, movieCredits, tvCredits } = data;
  const movies = personMovieWorks(movieCredits);
  const tvShows = personTVWorks(tvCredits);
  const pageUrl = absoluteLocalizedUrl(
    personHref(createSlug(details.name, details.id)),
    locale,
  );
  // TMDB sends the department in English in either language; named as the
  // people search names it (`PersonGrid`), so the two never disagree.
  const knownFor = details.known_for_department
    ? departmentName(details.known_for_department, locale)
    : null;

  const age = calculateAge(details.birthday, details.deathday, today);

  // TMDB's list is crowd-edited and repeats itself – the same romanisation
  // entered twice, or once with a stray space. Each alias is also its row's key,
  // so a repeat was a duplicate key as well as a duplicate line. Deduplicated
  // before the cut, so five slots show five different names.
  const aliases = [
    ...new Set((details.also_known_as ?? []).map((alias) => alias.trim())),
  ]
    .filter(Boolean)
    .slice(0, 5);

  // Career stats
  const allMovieYears = movies
    .map((m) => releaseYear(m.release_date))
    .filter((y): y is number => y !== null);
  const allTVYears = tvShows
    .map((t) => releaseYear(t.first_air_date))
    .filter((y): y is number => y !== null);
  const allYears = [...allMovieYears, ...allTVYears];
  const careerStart = allYears.length ? Math.min(...allYears) : null;
  const careerEnd = allYears.length ? Math.max(...allYears) : null;

  // "Known For" — scored by log(vote_count) * vote_average to favour
  // culturally significant works over lightly-rated talk-show appearances.
  // Cast and crew share one title row, with film and TV IDs kept separate.
  const knownForScore = (voteCount: number, voteAvg: number) =>
    Math.log10(voteCount + 1) * voteAvg;

  const knownForMovies = [...movies]
    .filter((m) => m.vote_average > 0 && m.vote_count >= 50)
    .sort(
      (a, b) =>
        knownForScore(b.vote_count, b.vote_average) -
        knownForScore(a.vote_count, a.vote_average),
    )
    .slice(0, 6);
  const knownForTV = [...tvShows]
    // Brief acting appearances are usually talk/award shows. Crew work is
    // still a contribution even when it covers only one or two episodes.
    .filter(
      (t) => t.vote_average > 0 && t.vote_count >= 50 &&
        (t.jobs.length > 0 || t.episode_count >= 3),
    )
    .sort(
      (a, b) =>
        knownForScore(b.vote_count, b.vote_average) -
        knownForScore(a.vote_count, a.vote_average),
    )
    .slice(0, 6);
  // Interleave movies and TV, pick top 6 overall
  const knownForCombined = [
    ...knownForMovies.map((m) => ({ type: "movie" as const, item: m })),
    ...knownForTV.map((t) => ({ type: "tv" as const, item: t })),
  ]
    .sort(
      (a, b) =>
        knownForScore(b.item.vote_count, b.item.vote_average) -
        knownForScore(a.item.vote_count, a.item.vote_average),
    )
    .slice(0, 6);

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <StructuredData
        type="Person"
        data={{
          url: pageUrl,
          name: details.name,
          overview: details.biography
            ?.split("\n")
            .find((l) => l.trim().length > 0)
            ?.slice(0, 300),
          poster_path: details.profile_path ?? undefined,
          release_date: details.birthday ?? undefined,
          deathDate: details.deathday ?? undefined,
          birthPlace: details.place_of_birth ?? undefined,
          jobTitle: knownFor ?? undefined,
          sameAs: details.imdb_id
            ? `https://www.imdb.com/name/${details.imdb_id}`
            : undefined,
          performerIn: knownForCombined.filter((w) => w.item.hasCastCredit).map((w) => ({
            type: w.type,
            name:
              w.type === "movie"
                ? (w.item as { title: string }).title
                : (w.item as { name: string }).name,
            // Built through `absoluteMediaUrl`, which uses the query-string form
            // the app actually serves. These used to be `/movie/<slug>`, a path
            // no route in a static export answers.
            url:
              w.type === "movie"
                ? absoluteMediaUrl(
                    "movie",
                    createSlug((w.item as { title: string }).title, w.item.id),
                    locale,
                  )
                : absoluteMediaUrl(
                    "tv",
                    createSlug((w.item as { name: string }).name, w.item.id),
                    locale,
                  ),
          })),
        }}
        locale={locale}
      />
      <StructuredData
        type="BreadcrumbList"
        data={{
          breadcrumbItems: [
            { name: t("Home", "Domů"), url: absoluteLocalizedUrl("/", locale) },
            {
              name: t("People", "Osobnosti"),
              url: absoluteLocalizedUrl("/people", locale),
            },
            { name: details.name, url: pageUrl },
          ],
        }}
        locale={locale}
      />
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <Breadcrumbs
          items={[
            { label: t("People", "Osobnosti"), href: "/people" },
            { label: details.name, href: "#" },
          ]}
        />
        {refreshError != null && (
          <SnapshotRefreshNotice
            className="mt-4"
            message={t(
              "Showing a saved copy of this page – the latest details could not be loaded.",
              "Zobrazujeme uloženou kopii stránky – aktuální údaje se nepodařilo načíst.",
            )}
            onRetry={reload}
            isRetrying={isRetrying}
          />
        )}

        <div className="grid md:grid-cols-3 gap-8 mt-6">
          {/* Sidebar */}
          <div className="md:col-span-1">
            <div className="relative aspect-2/3 w-full max-w-sm mx-auto mb-6">
              <Image
                src={tmdbApi.getImageUrl(details.profile_path, "w500")}
                alt={details.name}
                fill
                className="object-cover rounded-lg shadow-2xl"
                loading="eager"
                fetchPriority="high"
              />
            </div>

            {/* Personal Info */}
            <div className="bg-gray-800 rounded-lg p-4 space-y-3">
              <h2 className="text-lg font-bold border-b border-gray-700 pb-2">
                {t("Personal Info", "Osobní údaje")}
              </h2>

              {/* A <dl>, which every <dt>/<dd> pair below needs: outside one
                  they are invalid markup, and a screen reader loses the
                  term–value pairing that makes "Born" go with the date. */}
              <dl className="space-y-3">
                {knownFor && (
                  <div>
                    <dt className="text-gray-400 text-sm">
                      {t("Known For", "Obor")}
                    </dt>
                    <dd className="text-white">{knownFor}</dd>
                  </div>
                )}

                <div>
                  <dt className="text-gray-400 text-sm">{t("Gender", "Pohlaví")}</dt>
                  <dd className="text-white">
                    {formatGender(details.gender, locale)}
                  </dd>
                </div>

                {details.birthday && (
                  <div>
                    <dt className="text-gray-400 text-sm">
                      {details.deathday
                        ? t("Born", "Narození")
                        : t("Birthday", "Datum narození")}
                    </dt>
                    <dd className="text-white">
                      {formatDate(details.birthday, locale)}
                      {age && !details.deathday && (
                        <span className="text-gray-400 ml-1">
                          {ageNote(age, locale)}
                        </span>
                      )}
                    </dd>
                  </div>
                )}

                {details.deathday && (
                  <div>
                    <dt className="text-gray-400 text-sm">
                      {t("Day of Death", "Úmrtí")}
                    </dt>
                    <dd className="text-white">
                      {formatDate(details.deathday, locale)}
                      {age && (
                        <span className="text-gray-400 ml-1">
                          {agedNote(age, locale)}
                        </span>
                      )}
                    </dd>
                  </div>
                )}

                {details.place_of_birth && (
                  <div>
                    <dt className="text-gray-400 text-sm">
                      {t("Place of Birth", "Místo narození")}
                    </dt>
                    <dd className="text-white">{details.place_of_birth}</dd>
                  </div>
                )}

                {careerStart && (
                  <div>
                    <dt className="text-gray-400 text-sm">
                      {t("Career", "Kariéra")}
                    </dt>
                    <dd className="text-white">
                      {careerStart}
                      {careerEnd && careerEnd !== careerStart
                        ? ` – ${careerEnd}`
                        : ""}
                    </dd>
                  </div>
                )}

                {(movies.length > 0 || tvShows.length > 0) && (
                  <div>
                    <dt className="text-gray-400 text-sm">
                      {t("Credits", "Filmografie")}
                    </dt>
                    <dd className="text-white">
                      {movies.length > 0 && (
                        <span>
                          {locale === "cs"
                            ? formatCount(movies.length, locale, {
                                en: ["movie", "movies"],
                                cs: ["film", "filmy", "filmů"],
                              })
                            : `${movies.length} movies`}
                        </span>
                      )}
                      {movies.length > 0 &&
                        tvShows.length > 0 && (
                          <span className="text-gray-500 mx-1">·</span>
                        )}
                      {tvShows.length > 0 && (
                        <span>
                          {locale === "cs"
                            ? formatCount(tvShows.length, locale, {
                                en: ["TV show", "TV shows"],
                                cs: ["seriál", "seriály", "seriálů"],
                              })
                            : `${tvShows.length} TV shows`}
                        </span>
                      )}
                    </dd>
                  </div>
                )}

                {aliases.length > 0 && (
                  <div>
                    <dt className="text-gray-400 text-sm mb-1">
                      {t("Also Known As", "Další jména")}
                    </dt>
                    <dd className="space-y-1">
                      {aliases.map((alias) => (
                        <div key={alias} className="text-white text-sm">
                          {alias}
                        </div>
                      ))}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          </div>

          {/* Main Content */}
          <div className="md:col-span-2">
            <h1 className="text-4xl md:text-5xl font-bold mb-1">
              {details.name}
            </h1>
            {knownFor && (
              <p className="text-blue-400 font-medium mb-4">{knownFor}</p>
            )}

            {details.biography && (
              <PersonBiography biography={details.biography} />
            )}

            {/* Known For */}
            {knownForCombined.length > 0 && (
              <section className="mb-8">
                <h2 className="text-xl font-bold mb-4">
                  {t("Known For", "Nejznámější tituly")}
                </h2>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                  {knownForCombined.map(({ type, item }) => {
                    const title =
                      type === "movie"
                        ? (item as (typeof knownForMovies)[0]).title
                        : (item as (typeof knownForTV)[0]).name;
                    const href =
                      type === "movie"
                        ? movieHref(createSlug(title, item.id))
                        : tvHref(createSlug(title, item.id));
                    const date =
                      type === "movie"
                        ? (item as (typeof knownForMovies)[0]).release_date
                        : (item as (typeof knownForTV)[0]).first_air_date;
                    const year = releaseYear(date);

                    return (
                      <Link
                        key={`${type}-${item.id}`}
                        href={href}
                        prefetch={false}
                        className="group block"
                      >
                        <div className="relative aspect-2/3 mb-2 overflow-hidden rounded-lg bg-gray-800">
                          {/* Six to a row on a wide screen, three on a phone:
                              ~100–190px wide, so w300 at 2x. */}
                          <Image
                            src={tmdbApi.getImageUrl(item.poster_path, "w300")}
                            alt={title}
                            fill
                            className="object-cover group-hover:scale-105 transition-transform duration-200"
                            loading="eager"
                          />
                          <div className="absolute top-1 right-1 bg-black/70 rounded px-1 py-0.5 text-xs text-yellow-400 flex items-center gap-0.5">
                            ★ {formatRating(item.vote_average, locale)}
                          </div>
                        </div>
                        <p className="text-xs font-semibold text-white group-hover:text-blue-400 transition-colors leading-tight line-clamp-2">
                          {title}
                        </p>
                        {year && (
                          <p className="text-xs text-gray-500">{year}</p>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Full Filmography */}
            <PersonFilmography
              movieCredits={movies}
              tvCredits={tvShows}
            />
            {wikiContent && <WikipediaInsights content={wikiContent} />}
          </div>
        </div>
      </div>
    </div>
  );
}
