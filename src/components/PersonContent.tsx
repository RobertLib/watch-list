"use client";

import { Suspense } from "react";
import Image from "next/image";
import Link from "@/i18n/Link";
import { StarIcon } from "@/components/icons";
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
import { departmentName, PersonPlaceholder } from "@/components/PersonGrid";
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

// The personal-info facts: a quiet label over its value.
const TERM_CLASS = "text-[0.8125rem] text-fg-subtle";
const VALUE_CLASS = "mt-1 text-[0.9375rem] leading-snug text-fg";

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
    <div className="relative isolate pb-8">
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
      {/* A wash of the portrait's own colours behind the top of the page,
          running up under the see-through header. Decoration: the portrait
          itself is below, and this is the same file, so it costs nothing. */}
      {details.profile_path && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-16 -z-10 h-[36rem] overflow-hidden"
        >
          <Image
            src={tmdbApi.getImageUrl(details.profile_path, "w500")}
            alt=""
            fill
            className="scale-125 object-cover object-[center_20%] opacity-25 blur-3xl saturate-150"
            loading="eager"
          />
          <div className="absolute inset-0 bg-linear-to-b from-canvas/60 via-canvas/70 to-canvas" />
        </div>
      )}

      <div className="page-container pt-8 sm:pt-10">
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

        {/* Two columns from `lg` up: the portrait and the personal info on the
            left, everything else on the right. Below that the two wrappers
            step aside (`contents`) and their children share one grid, so a
            phone gets the portrait beside the name, then the biography, the
            facts and the credits – without a second copy of anything. */}
        <div className="mt-8 grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-5 gap-y-10 sm:mt-10 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-x-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-x-12 xl:grid-cols-[18rem_minmax(0,1fr)] xl:gap-x-16">
          {/* Sidebar */}
          <div className="contents lg:block">
            <div className="relative order-1 aspect-[2/3] w-full overflow-hidden rounded-2xl bg-surface-2 shadow-[0_30px_60px_-24px_rgb(0_0_0/0.85)] ring-1 ring-inset ring-white/[0.08] lg:order-none">
              {details.profile_path ? (
                <Image
                  src={tmdbApi.getImageUrl(details.profile_path, "w500")}
                  alt={details.name}
                  fill
                  className="object-cover"
                  loading="eager"
                  fetchPriority="high"
                />
              ) : (
                <PersonPlaceholder name={details.name} />
              )}
            </div>

            {/* Personal Info */}
            <div className="panel order-4 col-span-2 p-5 sm:p-6 lg:order-none lg:mt-8">
              <h2 className="mb-4 text-lg font-semibold text-fg">
                {t("Personal Info", "Osobní údaje")}
              </h2>

              {/* A <dl>, which every <dt>/<dd> pair below needs: outside one
                  they are invalid markup, and a screen reader loses the
                  term–value pairing that makes "Born" go with the date. */}
              <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-1 lg:gap-y-4">
                {knownFor && (
                  <div>
                    <dt className={TERM_CLASS}>
                      {t("Known For", "Obor")}
                    </dt>
                    <dd className={VALUE_CLASS}>{knownFor}</dd>
                  </div>
                )}

                <div>
                  <dt className={TERM_CLASS}>{t("Gender", "Pohlaví")}</dt>
                  <dd className={VALUE_CLASS}>
                    {formatGender(details.gender, locale)}
                  </dd>
                </div>

                {details.birthday && (
                  <div>
                    <dt className={TERM_CLASS}>
                      {details.deathday
                        ? t("Born", "Narození")
                        : t("Birthday", "Datum narození")}
                    </dt>
                    <dd className={VALUE_CLASS}>
                      {formatDate(details.birthday, locale)}
                      {age && !details.deathday && (
                        <span className="ml-1 text-fg-subtle">
                          {ageNote(age, locale)}
                        </span>
                      )}
                    </dd>
                  </div>
                )}

                {details.deathday && (
                  <div>
                    <dt className={TERM_CLASS}>
                      {t("Day of Death", "Úmrtí")}
                    </dt>
                    <dd className={VALUE_CLASS}>
                      {formatDate(details.deathday, locale)}
                      {age && (
                        <span className="ml-1 text-fg-subtle">
                          {agedNote(age, locale)}
                        </span>
                      )}
                    </dd>
                  </div>
                )}

                {details.place_of_birth && (
                  <div className="col-span-2 sm:col-span-1">
                    <dt className={TERM_CLASS}>
                      {t("Place of Birth", "Místo narození")}
                    </dt>
                    <dd className={VALUE_CLASS}>{details.place_of_birth}</dd>
                  </div>
                )}

                {careerStart && (
                  <div>
                    <dt className={TERM_CLASS}>
                      {t("Career", "Kariéra")}
                    </dt>
                    <dd className={`${VALUE_CLASS} tabular`}>
                      {careerStart}
                      {careerEnd && careerEnd !== careerStart
                        ? ` – ${careerEnd}`
                        : ""}
                    </dd>
                  </div>
                )}

                {(movies.length > 0 || tvShows.length > 0) && (
                  <div>
                    <dt className={TERM_CLASS}>
                      {t("Credits", "Filmografie")}
                    </dt>
                    <dd className={VALUE_CLASS}>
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
                          <span className="mx-1.5 text-fg-subtle">·</span>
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
                  <div className="col-span-2 sm:col-span-3 lg:col-span-1">
                    <dt className={`${TERM_CLASS} mb-2`}>
                      {t("Also Known As", "Další jména")}
                    </dt>
                    <dd className="flex flex-wrap gap-1.5">
                      {aliases.map((alias) => (
                        <div
                          key={alias}
                          className="inline-flex min-h-7 max-w-full items-center rounded-full bg-white/[0.06] px-3 py-1 text-[0.8125rem] leading-snug text-fg-muted ring-1 ring-inset ring-line"
                        >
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
          <div className="contents lg:block lg:min-w-0">
            <div className="order-2 min-w-0 self-end lg:order-none lg:self-auto">
              {knownFor && (
                <p className="eyebrow mb-3 sm:mb-4">{knownFor}</p>
              )}
              <h1 className="heading-display wrap-break-word text-4xl text-fg sm:text-6xl xl:text-7xl">
                {details.name}
              </h1>
            </div>

            {details.biography && (
              <div className="order-3 col-span-2 lg:order-none lg:mt-10">
                <PersonBiography biography={details.biography} />
              </div>
            )}

            {/* Known For */}
            {knownForCombined.length > 0 && (
              <section className="order-5 col-span-2 lg:order-none lg:mt-14">
                <h2 className="section-title mb-5 sm:mb-6">
                  {t("Known For", "Nejznámější tituly")}
                </h2>
                <div className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-6 sm:gap-x-4">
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
                        className="group block min-w-0 rounded-xl focus-visible:outline-none"
                      >
                        <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-surface-2 shadow-[var(--shadow-card)] ring-1 ring-inset ring-white/[0.06] transition-[transform,box-shadow] duration-500 ease-[var(--ease-out-expo)] group-hover:-translate-y-1 group-hover:shadow-[0_24px_48px_-20px_rgb(0_0_0/0.9)] group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-accent">
                          {/* Six to a row on a wide screen, three on a phone:
                              ~100–190px wide, so w300 at 2x. */}
                          <Image
                            src={tmdbApi.getImageUrl(item.poster_path, "w300")}
                            alt={title}
                            fill
                            className="poster-zoom"
                            loading="eager"
                          />
                          <div className="glass absolute right-1.5 top-1.5 flex h-6 items-center gap-1 rounded-lg border-white/10 px-1.5 text-[0.6875rem] font-semibold text-fg">
                            <StarIcon className="size-3 fill-accent text-accent" aria-hidden="true" />
                            <span className="tabular">{formatRating(item.vote_average, locale)}</span>
                          </div>
                        </div>
                        <p className="mt-2.5 line-clamp-2 px-0.5 text-[0.8125rem] font-medium leading-snug text-fg transition-colors group-hover:text-accent">
                          {title}
                        </p>
                        {year && (
                          <p className="tabular mt-0.5 px-0.5 text-xs text-fg-subtle">{year}</p>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Full Filmography */}
            <div className="order-6 col-span-2 lg:order-none lg:mt-14">
              <PersonFilmography
                movieCredits={movies}
                tvCredits={tvShows}
              />
            </div>
            {wikiContent && (
              <div className="order-7 col-span-2 lg:order-none lg:mt-6">
                <WikipediaInsights content={wikiContent} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
