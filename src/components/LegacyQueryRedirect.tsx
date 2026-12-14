"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LoadingSection } from "@/components/LoadingSpinner";
import { NotFoundNotice } from "@/components/NotFoundNotice";
import { findGenreById, genreSlug } from "@/lib/genre-catalog";
import { findStreamingPlatform } from "@/lib/streaming-landing";
import { findMood } from "@/lib/moods";
import { sanitizeWatchProvidersFilter } from "@/lib/watch-provider-settings";
import { genreHref, moodHref, prefixLocale } from "@/lib/routes";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { extractIdFromSlug } from "@/lib/utils";
import type { Locale } from "@/i18n/locale";
import type { MediaType } from "@/types/tmdb";

/**
 * The query-string addresses genres and moods had before they became paths.
 *
 * `/genres/movie?genre=action-28&provider=netflix` and `/mood?id=easy-watch`
 * were the only form for a while, so they are in bookmarks, shared links and
 * the visitor's history. `/genres/movie` and `/mood` are still real pages, and
 * all they do now is move the visitor to the path that replaced the query –
 * filters and page number included. They stay `noindex`: a redirect done in the
 * browser is nothing a search engine should index.
 */

/** Where an old genre URL lives now, or `null` for a genre that does not exist. */
export function legacyGenreQueryTarget(
  mediaType: MediaType,
  params: URLSearchParams,
  locale: Locale = "en",
): string | null {
  // `/genres/movie` on its own names no genre: the index of them is the answer.
  if (!params.has("genre")) return "/genres";

  const genre = findGenreById(
    mediaType,
    extractIdFromSlug(params.get("genre") ?? ""),
  );
  if (!genre) return null;

  // `provider` meant two things in the old URLs: a platform slug
  // (`?provider=netflix`), which is a landing path now, and the filter bar's
  // own value (`?provider=8`, `?provider=mine`), which is still a filter and
  // has to survive the move. Anything that is neither is dropped.
  const rest = new URLSearchParams(params);
  const platform = findStreamingPlatform(rest.get("provider") ?? "", locale);
  const providerFilter = platform
    ? ""
    : sanitizeWatchProvidersFilter(rest.get("provider"));
  if (providerFilter) rest.set("provider", providerFilter);
  else rest.delete("provider");

  // `genreHref` drops `genre` from the rest itself.
  return genreHref(mediaType, genreSlug(genre), {
    provider: platform?.slug,
    filterQuery: rest.toString(),
  });
}

/** Where an old mood URL lives now, or `null` for a mood that does not exist. */
export function legacyMoodQueryTarget(params: URLSearchParams): string | null {
  const mood = findMood(params.get("id") ?? "");
  if (!mood) return null;

  const page = parseInt(params.get("page") ?? "1", 10);
  return moodHref(mood.slug, Number.isFinite(page) ? page : undefined);
}

export function LegacyGenreQueryRedirect({ mediaType }: { mediaType: MediaType }) {
  const t = useT();
  const locale = useLocale();
  const heading =
    mediaType === "movie"
      ? t("Movies by genre", "Filmy podle žánru")
      : t("TV shows by genre", "Seriály podle žánru");
  return (
    <Suspense fallback={<RedirectPending heading={heading} />}>
      <QueryRedirect
        heading={heading}
        target={(params) => legacyGenreQueryTarget(mediaType, params, locale)}
        notFound={
          <NotFoundNotice
            title={t("Genre not found", "Žánr nenalezen")}
            description={t(
              "That genre does not exist, or the link is incomplete.",
              "Takový žánr neexistuje, nebo je odkaz neúplný.",
            )}
            backHref="/genres"
            backLabel={t("Browse genres", "Procházet žánry")}
          />
        }
      />
    </Suspense>
  );
}

export function LegacyMoodQueryRedirect() {
  const t = useT();
  const heading = t("Mood", "Nálada");
  return (
    <Suspense fallback={<RedirectPending heading={heading} />}>
      <QueryRedirect
        heading={heading}
        target={legacyMoodQueryTarget}
        notFound={
          <NotFoundNotice
            title={t("Mood not found", "Nálada nenalezena")}
            description={t(
              "That is not one of the moods on offer. Pick another kind of evening.",
              "Takovou náladu v nabídce nemáme. Vyberte si jiný druh večera.",
            )}
            backHref="/moods"
            backLabel={t("All moods", "Všechny nálady")}
          />
        }
      />
    </Suspense>
  );
}

function QueryRedirect({
  heading,
  target,
  notFound,
}: {
  heading: string;
  target: (params: URLSearchParams) => string | null;
  notFound: React.ReactNode;
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const locale = useLocale();
  const href = target(new URLSearchParams(searchParams.toString()));

  // Replace, so Back skips the old address instead of bouncing off it. The
  // target is an English genre or mood path; a Czech page's old address goes
  // to the same page in the Czech tree.
  useEffect(() => {
    if (href) router.replace(prefixLocale(href, locale));
  }, [href, router, locale]);

  return href ? <RedirectPending heading={heading} /> : notFound;
}

/**
 * The page until the redirect lands. Its `<h1>` is read out, not shown – and
 * it is what a crawler finds at an old address, which is built without its
 * query string and so is never anything but this.
 */
function RedirectPending({ heading }: { heading: string }) {
  return (
    <div className="min-h-screen">
      <h1 className="sr-only">{heading}</h1>
      <div className="page-container pb-8 pt-10 sm:pt-14">
        <LoadingSection count={18} />
      </div>
    </div>
  );
}
