"use client";

import { Suspense, useMemo } from "react";
import Link from "@/i18n/Link";
import { useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  FileSearch,
  Film,
  Link2,
  Search,
  SearchX,
  Shapes,
  Tv,
  Users,
} from "lucide-react";
import { MediaGrid } from "@/components/MediaGrid";
import { LinkedTitle, UnreadableLink, UnreadableLinkNote, isIdLink } from "@/components/LinkedTitle";
import { PersonGrid } from "@/components/PersonGrid";
import { LoadingSection } from "@/components/LoadingSpinner";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useSettingsKey } from "@/hooks/useSettings";
import { tmdbApi } from "@/lib/tmdb";
import { sanitizePage } from "@/lib/discover-filters";
import { parseTitleLink, sharedQuery, wordsBesideLink } from "@/lib/title-links";
import type { MediaItem, MediaType } from "@/types/tmdb";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount, formatNumber } from "@/i18n/format";

const MAX_QUERY_LENGTH = 200;
const MAX_SHARED_LENGTH = 2000;

function readQuery(value: string | null): string {
  return (value ?? "").slice(0, MAX_QUERY_LENGTH).trim();
}

export function SearchContent() {
  return (
    <Suspense fallback={<SearchSkeleton />}>
      <SearchResults />
    </Suspense>
  );
}

function SearchSkeleton() {
  const t = useT();
  return (
    <div className="page-container pb-8 pt-10 sm:pt-14">
      <div className="mb-10 sm:mb-12">
        <div className="skeleton h-3 w-28 rounded-full" />
        {/* The heading's place, and its name until the query replaces it –
            the HTML is built without a query, so this is what a crawler gets. */}
        <h1 className="skeleton mt-4 h-12 w-72 max-w-full rounded-xl sm:h-14 sm:w-96">
          <span className="sr-only">{t("Search", "Hledání")}</span>
        </h1>
        <div className="skeleton mt-5 h-4 w-44 rounded-full" />
      </div>
      <LoadingSection count={18} />
    </div>
  );
}

function SearchResults() {
  const searchParams = useSearchParams();
  // `q` from the search box; `url`, `text` or `title` when another app shared
  // a link to this one (the manifest's share target).
  const shared = sharedQuery(searchParams);
  const typed = readQuery(shared);
  // Read before the query's length cap: shared text can put a long sentence
  // in front of its link.
  const link = useMemo(() => parseTitleLink(shared.slice(0, MAX_SHARED_LENGTH)), [shared]);
  // A link with the title's name in its address is a search for that name; a
  // link with an id is looked up instead (`LinkedTitle`), and searches nothing.
  // One that names nothing – Netflix's numbers – is a search for the words that
  // came with it, if any did: a share's `title`, or the text around the link.
  const unread = link?.kind === "unreadable" || link?.kind === "unknown" ? link : null;
  const query =
    link?.kind === "search"
      ? link.query
      : unread
        ? readQuery(wordsBesideLink(searchParams))
        : link
          ? ""
          : typed;
  const page = sanitizePage(Number(searchParams.get("page")) || 1);
  const settingsKey = useSettingsKey();
  const locale = useLocale();
  const t = useT();

  useDocumentTitle(
    query ? t(`${query} – search`, `${query} – hledání`) : t("Search", "Hledání"),
  );

  const { data, isLoading, error, reload } = useAsyncData(
    async () => query ? tmdbApi.searchMultiWithPeople(query, page) : null,
    [query, page, settingsKey],
  );

  if (isIdLink(link)) return <LinkedTitle link={link} />;
  if (unread && !query) return <UnreadableLink link={unread} />;
  if (!query) return <EmptyQuery />;
  if (isLoading) return <SearchSkeleton />;

  const failed = Boolean(error);
  const items = link?.kind === "search"
    ? preferLinked(data?.results ?? [], link.year, link.mediaType)
    : data?.results ?? [];
  const persons = data?.people ?? [];
  const totalPages = Math.min(data?.total_pages ?? 1, 500);
  const totalResults = data?.total_results ?? 0;

  const hasAnything = items.length > 0 || persons.length > 0;

  // `sanitizePage` only knows TMDB's hard ceiling of 500, not how many pages this
  // particular query has – so a hand-typed `?page=9999` used to render
  // "page 500 of 64" above an empty grid.
  const isBeyondLastPage = !failed && page > totalPages && totalResults > 0;

  if (isBeyondLastPage) {
    return (
      <div className="page-container flex flex-col items-center pb-8 pt-16 text-center sm:pt-24">
        <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-surface-2 text-fg-subtle">
          <SearchX className="size-6" aria-hidden="true" />
        </div>
        <h1 className="heading-display max-w-3xl wrap-break-word text-4xl text-fg sm:text-5xl">{query}</h1>
        <p className="mx-auto mt-4 max-w-md text-fg-muted">
          {locale === "cs" ? (
            <>
              Toto hledání má jen{" "}
              {formatCount(totalPages, locale, {
                en: ["page", "pages"],
                cs: ["stránku", "stránky", "stránek"],
              })}{" "}
              výsledků.
            </>
          ) : (
            <>
              There {totalPages === 1 ? "is" : "are"} only {totalPages} page
              {totalPages === 1 ? "" : "s"} of results for this search.
            </>
          )}
        </p>
        <Link
          href={searchHref(query, 1)}
          prefetch={false}
          className="btn btn-primary mt-8"
        >
          {t("Back to the first page", "Zpět na první stránku")}
        </Link>
      </div>
    );
  }

  const showJumpLinks = items.length > 0 && persons.length > 0;

  return (
    <div className="pb-8">
      <header className="page-container pt-10 sm:pt-14">
        <p className="eyebrow mb-3 sm:mb-4">
          {t("Search results", "Výsledky hledání")}
        </p>
        <h1 className="heading-display max-w-5xl wrap-break-word text-5xl text-fg sm:text-6xl lg:text-7xl">
          <span aria-hidden="true" className="text-accent">“</span>
          {query}
          <span aria-hidden="true" className="text-accent">”</span>
        </h1>
        {link?.kind === "search" && (
          <p className="mt-3 flex items-center gap-2 text-sm text-fg-subtle">
            <Link2 className="size-3.5 shrink-0" aria-hidden="true" />
            {t(
              `${link.source} · the title read from your link`,
              `${link.source} · název vyčtený z vašeho odkazu`,
            )}
          </p>
        )}
        {unread && <UnreadableLinkNote link={unread} />}
        {!failed && (
          <p className="tabular mt-4 text-base text-fg-muted sm:mt-5 sm:text-lg">
            {totalResults > 0
              ? t(
                  `${formatNumber(totalResults, locale)} result${
                    totalResults === 1 ? "" : "s"
                  }${totalPages > 1 ? ` · page ${page} of ${totalPages}` : ""}`,
                  `${formatCount(totalResults, locale, {
                    en: ["result", "results"],
                    cs: ["výsledek", "výsledky", "výsledků"],
                  })}${totalPages > 1 ? ` · stránka ${page} z ${totalPages}` : ""}`,
                )
              : t("No results matched.", "Nic jsme nenašli.")}
          </p>
        )}

        {/* Jumps to each kind of result on this page – the people come
            after a full grid of titles, a long scroll on a phone. */}
        {showJumpLinks && (
          <div className="mt-6 flex flex-wrap gap-2 sm:mt-8">
            <a href="#titles-heading" className="chip h-10 px-4">
              <Clapperboard className="size-4" aria-hidden="true" />
              {t("Movies and TV shows", "Filmy a seriály")}
            </a>
            <a href="#people-heading" className="chip h-10 px-4">
              <Users className="size-4" aria-hidden="true" />
              {t("People", "Osobnosti")}
            </a>
          </div>
        )}
      </header>

      {failed && (
        <LoadFailureNotice
          title={t(
            "Could not load search results",
            "Výsledky hledání se nepodařilo načíst",
          )}
          description={t(
            "TMDB did not answer. Check your connection and try again.",
            "TMDB neodpovídá. Zkontrolujte připojení a zkuste to znovu.",
          )}
          onRetry={reload}
          compact
        />
      )}

      <div className="page-container">
        {!failed && !hasAnything && (
          totalResults > 0
            ? <NoResultsOnPage query={query} page={page} />
            : <NoResults query={query} />
        )}

        {items.length > 0 && (
          <section aria-labelledby="titles-heading" className="mt-10 sm:mt-12">
            <h2 id="titles-heading" className="section-title mb-5 scroll-mt-24 sm:mb-6">
              {t("Movies and TV shows", "Filmy a seriály")}
            </h2>
            <MediaGrid items={items} />
          </section>
        )}

        {persons.length > 0 && (
          <section
            aria-labelledby="people-heading"
            className={items.length > 0 ? "mt-16 sm:mt-20" : "mt-10 sm:mt-12"}
          >
            <h2
              id="people-heading"
              className="section-title mb-5 scroll-mt-24 sm:mb-6"
            >
              {t("People", "Osobnosti")}
            </h2>
            <PersonGrid people={persons} />
          </section>
        )}

        {totalPages > 1 && (
          <Pagination query={query} page={page} totalPages={totalPages} />
        )}
      </div>
    </div>
  );
}

/**
 * A link's search, with what the address said first: a Letterboxd or Trakt
 * slug often ends with the year ("dune-2021"), and most say film or series.
 * Stable, so TMDB's own order holds within each.
 */
function preferLinked(
  items: MediaItem[],
  year: number | null,
  mediaType: MediaType | null,
): MediaItem[] {
  if (year === null && mediaType === null) return items;
  const score = (item: MediaItem) =>
    (year !== null && item.release_date.startsWith(String(year)) ? 2 : 0) +
    (mediaType !== null && item.media_type === mediaType ? 1 : 0);
  return items
    .map((item, index) => ({ item, index, score: score(item) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ item }) => item);
}

function searchHref(query: string, page: number): string {
  const params = new URLSearchParams({ q: query });
  if (page > 1) params.set("page", String(page));

  return `/search?${params.toString()}`;
}

/**
 * Plain links rather than a "load more" button.
 *
 * Each page is then its own URL: the Back button returns to where the visitor
 * was, and a page of results can be sent to someone.
 */
function Pagination({
  query,
  page,
  totalPages,
}: {
  query: string;
  page: number;
  totalPages: number;
}) {
  const hasPrevious = page > 1;
  const hasNext = page < totalPages;
  const t = useT();
  const previous = t("Previous", "Předchozí");
  const next = t("Next", "Další");

  return (
    <nav
      aria-label={t("Search result pages", "Stránky výsledků hledání")}
      className="mt-14 flex items-center justify-center gap-2 border-t border-line pt-8 sm:mt-16 sm:gap-3"
    >
      {hasPrevious ? (
        <Link
          href={searchHref(query, page - 1)}
          prefetch={false}
          rel="prev"
          className="btn btn-secondary"
        >
          <ChevronLeft className="size-[18px]" aria-hidden="true" />
          {previous}
        </Link>
      ) : (
        <span className="btn btn-secondary pointer-events-none opacity-40">
          <ChevronLeft className="size-[18px]" aria-hidden="true" />
          {previous}
        </span>
      )}

      <span
        className="tabular inline-flex h-11 min-w-20 items-center justify-center px-3 text-sm font-medium text-fg-muted"
        aria-current="page"
      >
        {page} / {totalPages}
      </span>

      {hasNext ? (
        <Link
          href={searchHref(query, page + 1)}
          prefetch={false}
          rel="next"
          className="btn btn-secondary"
        >
          {next}
          <ChevronRight className="size-[18px]" aria-hidden="true" />
        </Link>
      ) : (
        <span className="btn btn-secondary pointer-events-none opacity-40">
          {next}
          <ChevronRight className="size-[18px]" aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}

function NoResultsOnPage({ query, page }: { query: string; page: number }) {
  const t = useT();

  return (
    <div className="flex flex-col items-center py-16 text-center sm:py-20">
      <div className="mb-5 grid size-14 place-items-center rounded-2xl bg-surface-2 text-fg-subtle">
        <FileSearch className="size-6" aria-hidden="true" />
      </div>
      <h2 className="mb-2 text-xl font-semibold text-fg">
        {t("No results on this page", "Na této stránce nic není")}
      </h2>
      <p className="mx-auto max-w-md text-fg-muted">
        {t(
          "Try another results page or return to the first page.",
          "Zkuste jinou stránku výsledků, nebo se vraťte na první.",
        )}
      </p>
      {page > 1 && (
        <Link
          href={searchHref(query, 1)}
          prefetch={false}
          className="btn btn-primary mt-7"
        >
          {t("Back to the first page", "Zpět na první stránku")}
        </Link>
      )}
    </div>
  );
}

function NoResults({ query }: { query: string }) {
  const t = useT();

  return (
    <div className="flex flex-col items-center py-16 text-center sm:py-20">
      <div className="mb-5 grid size-14 place-items-center rounded-2xl bg-surface-2 text-fg-subtle">
        <SearchX className="size-6" aria-hidden="true" />
      </div>
      <h2 className="mb-2 max-w-xl wrap-break-word text-xl font-semibold text-fg sm:text-2xl">
        {t(`Nothing found for “${query}”`, `Pro „${query}“ jsme nic nenašli`)}
      </h2>
      <p className="mx-auto max-w-md leading-relaxed text-fg-muted">
        {t(
          "Check the spelling, try fewer words, or use the original title – TMDb indexes films under the language they were released in.",
          "Zkontrolujte pravopis, zkuste méně slov, nebo zadejte původní název – TMDb vede filmy pod jazykem, ve kterém vznikly.",
        )}
      </p>
      <BrowseLinks />
    </div>
  );
}

function EmptyQuery() {
  const locale = useLocale();
  const t = useT();
  const slash = <kbd className="kbd mx-0.5 align-[0.1em]">/</kbd>;

  return (
    <div className="page-container flex flex-col items-center pb-8 pt-16 text-center sm:pt-24">
      <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-surface-2 text-fg-subtle">
        <Search className="size-6" aria-hidden="true" />
      </div>
      <h1 className="heading-display text-5xl text-fg sm:text-6xl">{t("Search", "Hledání")}</h1>
      <p className="mx-auto mt-4 max-w-md leading-relaxed text-fg-muted">
        {locale === "cs" ? (
          <>
            Vyhledejte jakýkoli film, seriál nebo osobnost. Použijte
            vyhledávací pole v záhlaví, nebo kdekoli na webu stiskněte {slash}.
            Vložit můžete i odkaz z IMDb, ČSFD, Letterboxdu nebo Wikipedie –
            najdeme titul, na který vede.
          </>
        ) : (
          <>
            Look up any film, series or person. Use the search box in the
            header, or press {slash} from anywhere on the site.
            You can paste a link from IMDb, ČSFD, Letterboxd or Wikipedia
            too, and we will find the title it leads to.
          </>
        )}
      </p>
      <BrowseLinks />
    </div>
  );
}

function BrowseLinks() {
  const t = useT();

  return (
    <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
      {[
        { href: "/movies", label: t("Browse movies", "Procházet filmy"), icon: Film },
        { href: "/tv-shows", label: t("Browse TV shows", "Procházet seriály"), icon: Tv },
        { href: "/genres", label: t("Browse genres", "Procházet žánry"), icon: Shapes },
      ].map((link) => (
        <Link
          key={link.href}
          href={link.href}
          prefetch={false}
          className="btn btn-secondary"
        >
          <link.icon className="size-[18px]" aria-hidden="true" />
          {link.label}
        </Link>
      ))}
    </div>
  );
}
