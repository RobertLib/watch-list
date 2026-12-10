"use client";

import { Suspense } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { tmdbApi } from "@/lib/tmdb";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { MemoizedMediaCard } from "@/components/MediaCard";
import { StructuredData } from "@/components/StructuredData";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { NotFoundNotice, isNotFoundError } from "@/components/NotFoundNotice";
import { LoadingSection } from "@/components/LoadingSpinner";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useCanonicalUrl } from "@/hooks/useCanonicalUrl";
import { extractIdFromSlug, createSlug } from "@/lib/utils";
import { absoluteLocalizedUrl, collectionHref } from "@/lib/routes";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount } from "@/i18n/format";
import type { MediaItem } from "@/types/tmdb";

/** A film series – "the Alien collection" – named by `?id=` like every title. */
export function CollectionContent() {
  return (
    <Suspense fallback={<CollectionSkeleton />}>
      <CollectionDetail />
    </Suspense>
  );
}

/** The parts grid: the same tracks `LoadingSection` lays its skeleton on. */
const PARTS_GRID =
  "grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-9 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6";

function CollectionSkeleton() {
  const t = useT();
  return (
    <div>
      {/* The page's heading until the collection's name replaces it – and,
          as the HTML is built without the `?id=`, all a crawler finds. */}
      <h1 className="sr-only">{t("Collection", "Kolekce")}</h1>
      <div className="relative -mt-16 overflow-hidden" aria-hidden="true">
        <div className="absolute inset-0">
          <div className="skeleton absolute inset-0 opacity-60" />
          <div className="absolute inset-0 bg-linear-to-r from-canvas via-canvas/70 to-canvas/0 lg:w-3/4" />
          <div className="absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-canvas via-canvas/80 to-canvas/0" />
        </div>
        <div className="page-container relative flex min-h-[24rem] flex-col justify-between gap-10 pb-10 pt-24 sm:min-h-[30rem] sm:pb-14 sm:pt-28">
          <div className="skeleton h-4 w-48 rounded-full" />
          <div className="flex items-end gap-5 sm:gap-8">
            <div className="skeleton aspect-2/3 w-24 shrink-0 rounded-xl sm:w-36 sm:rounded-2xl" />
            <div className="min-w-0 flex-1 pb-1">
              <div className="skeleton h-3 w-20 rounded-full" />
              <div className="skeleton mt-4 h-10 w-4/5 max-w-lg rounded-xl sm:h-14" />
              <div className="skeleton mt-4 h-4 w-16 rounded-full" />
            </div>
          </div>
        </div>
      </div>
      <div className="page-container pt-4 sm:pt-6">
        <LoadingSection
          title={t("Loading collection...", "Načítání kolekce…")}
          count={4}
        />
      </div>
    </div>
  );
}

function CollectionDetail() {
  const searchParams = useSearchParams();
  const id = extractIdFromSlug(searchParams.get("id") ?? "");
  const locale = useLocale();
  const t = useT();

  const { data, isLoading, error, reload } = useAsyncData(
    async () => (id ? tmdbApi.getCollectionDetails(id) : null),
    [id],
  );

  useDocumentTitle(data ? data.name : null);
  useCanonicalUrl(
    data
      ? absoluteLocalizedUrl(collectionHref(createSlug(data.name, data.id)), locale)
      : null,
  );

  if (isLoading) return <CollectionSkeleton />;

  // A miss and a failure are different pages. TMDB answering 404 means the
  // title is not there; TMDB not answering – a rate limit, a timeout, an
  // outage – means it may well be, and deserves a "try again" rather than a
  // "does not exist".
  if (error && !isNotFoundError(error)) {
    return (
      <LoadFailureNotice
        title={t("Could not load this collection", "Kolekci se nepodařilo načíst")}
        description={t(
          "TMDB did not answer. It may be a connection problem, or the service may be busy – the collection is probably still there.",
          "TMDB neodpovídá. Může jít o potíže s připojením, nebo je služba přetížená – kolekce tam nejspíš pořád je.",
        )}
        onRetry={reload}
      />
    );
  }

  if (!data) {
    return (
      <NotFoundNotice
        title={t("Collection not found", "Kolekce nenalezena")}
        description={t(
          "We could not find that collection. It may have been removed from TMDB, or the link may be incomplete.",
          "Tuto kolekci jsme nenašli. Možná byla z TMDB odstraněna, nebo je odkaz neúplný.",
        )}
        backHref="/movies"
        backLabel={t("Browse movies", "Procházet filmy")}
      />
    );
  }

  const collection = data;
  const canonicalUrl = absoluteLocalizedUrl(
    collectionHref(createSlug(collection.name, collection.id)),
    locale,
  );

  // Release order, undated parts last. TMDB lists an announced sequel with
  // `release_date: ""`, which used to read as time zero and put the film nobody
  // has seen yet ahead of the first one. The dates are ISO `YYYY-MM-DD`, so they
  // compare correctly as strings – and without a `Date`, no time zone can shift
  // one across midnight.
  const sortedParts = [...collection.parts].sort((a, b) => {
    const dateA = a.release_date || null;
    const dateB = b.release_date || null;
    if (dateA === dateB) return 0;
    if (dateA === null) return 1;
    if (dateB === null) return -1;
    return dateA < dateB ? -1 : 1;
  });

  const movies: MediaItem[] = sortedParts.map((movie) => ({
    ...movie,
    title: movie.title,
    media_type: "movie" as const,
  }));

  return (
    <div>
      <StructuredData
        type="MovieCollection"
        data={{
          url: canonicalUrl,
          name: collection.name,
          overview: collection.overview ?? undefined,
          poster_path: collection.poster_path ?? undefined,
          parts: sortedParts.map((p) => ({
            id: p.id,
            title: p.title,
            release_date: p.release_date,
            poster_path: p.poster_path,
          })),
        }}
        locale={locale}
      />
      <StructuredData
        type="BreadcrumbList"
        data={{
          breadcrumbItems: [
            { name: t("Home", "Domů"), url: absoluteLocalizedUrl("/", locale) },
            { name: t("Movies", "Filmy"), url: absoluteLocalizedUrl("/movies", locale) },
            { name: collection.name, url: canonicalUrl },
          ],
        }}
        locale={locale}
      />
      {/* Header: the backdrop runs up under the see-through fixed header
          (`-mt-16`), like a title's own page. */}
      <div className="relative -mt-16">
        {collection.backdrop_path && (
          <div className="grain absolute inset-0 overflow-hidden">
            <Image
              src={tmdbApi.getImageUrl(collection.backdrop_path, "w1280")}
              alt={collection.name}
              fill
              className="animate-hero-zoom object-cover object-[center_25%]"
              preload
            />
            {/* Left fade for the text, bottom fade into the page, a top wash
                for the header that floats over it. */}
            <div className="absolute inset-0 bg-linear-to-r from-canvas via-canvas/70 to-canvas/0 sm:via-canvas/55 lg:w-3/4" />
            <div className="absolute inset-x-0 bottom-0 h-3/4 bg-linear-to-t from-canvas via-canvas/80 to-canvas/0" />
            <div className="absolute inset-x-0 top-0 h-40 bg-linear-to-b from-canvas/70 to-canvas/0" />
          </div>
        )}

        <div className="page-container relative flex min-h-[24rem] flex-col justify-between gap-10 pb-10 pt-24 sm:min-h-[30rem] sm:pb-14 sm:pt-28">
          <Breadcrumbs
            items={[
              { label: t("Movies", "Filmy"), href: "/movies" },
              { label: collection.name, href: "#" },
            ]}
          />

          <div className="animate-fade-up">
            {/* Poster + title */}
            <div className="flex items-end gap-5 sm:gap-8">
              {collection.poster_path && (
                <div className="relative aspect-2/3 w-24 shrink-0 overflow-hidden rounded-xl bg-surface-2 shadow-[0_30px_60px_-24px_rgb(0_0_0/0.9)] ring-1 ring-white/10 sm:w-36 sm:rounded-2xl">
                  {/* Shown at 144px wide at most: w300 covers that at 2x. */}
                  <Image
                    src={tmdbApi.getImageUrl(collection.poster_path, "w300")}
                    alt={collection.name}
                    fill
                    className="object-cover"
                  />
                </div>
              )}
              <div className="min-w-0 pb-1">
                <p className="eyebrow mb-3">
                  {t("Collection", "Kolekce")}
                </p>
                <h1 className="heading-display text-[2.25rem] text-fg drop-shadow-[0_2px_24px_rgb(0_0_0/0.5)] sm:text-6xl lg:text-7xl">
                  {collection.name}
                </h1>
                <p className="tabular mt-3 text-sm text-fg-muted sm:text-base">
                  {formatCount(movies.length, locale, {
                    en: ["film", "films"],
                    cs: ["film", "filmy", "filmů"],
                  })}
                </p>
              </div>
            </div>

            {collection.overview && (
              <p className="mt-6 max-w-3xl text-base leading-relaxed text-fg-muted sm:mt-8 sm:text-lg">
                {collection.overview}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="page-container pt-4 sm:pt-6">
        <div className={PARTS_GRID}>
          {movies.map((movie, index) => (
            <MemoizedMediaCard key={`${movie.id}-${index}`} item={movie} fluid />
          ))}
        </div>
      </div>
    </div>
  );
}
