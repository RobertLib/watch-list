"use client";

import Link from "@/i18n/Link";
import Image from "next/image";
import { Film, Tv, Eye, ArrowRight } from "lucide-react";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { useWatched } from "@/contexts/WatchedContext";
import { getImageUrl } from "@/lib/tmdb-image";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount, pluralForm, type PluralForms } from "@/i18n/format";

// The saved count's English sentence stays as written, so only its Czech half
// is read; the nouns after the bold counts below go through `pluralForm` whole.
const SAVED_TITLES: PluralForms = {
  en: ["title saved", "titles saved"],
  cs: ["uložený titul", "uložené tituly", "uložených titulů"],
};
const MOVIES: PluralForms = {
  en: ["movie", "movies"],
  cs: ["film", "filmy", "filmů"],
};
const TV_SHOWS: PluralForms = {
  en: ["TV show", "TV shows"],
  cs: ["seriál", "seriály", "seriálů"],
};
const WATCHED: PluralForms = {
  en: ["watched", "watched"],
  cs: ["zhlédnutý", "zhlédnuté", "zhlédnutých"],
};

export function HomeWatchlistPanel() {
  const { watchlist, isLoading } = useWatchlist();
  const { watched } = useWatched();
  const locale = useLocale();
  const t = useT();

  if (isLoading) return null;
  if (watchlist.length === 0) return null;

  const movies = watchlist.filter((item) => item.mediaType === "movie");
  const tvShows = watchlist.filter((item) => item.mediaType === "tv");

  // Show last 5 added items as poster thumbnails
  const recentItems = [...watchlist]
    .sort(
      (a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime(),
    )
    .slice(0, 5);

  const statClass =
    "chip h-10 gap-2 px-3.5 text-[0.8125rem] hover:shadow-[inset_0_0_0_1px_var(--color-line-strong)]";

  return (
    <section
      aria-labelledby="watchlist-summary-heading"
      className="panel relative overflow-hidden p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2
            id="watchlist-summary-heading"
            className="font-display text-2xl leading-tight tracking-[-0.01em] text-fg sm:text-[1.75rem]"
          >
            {t("Your Watchlist", "Váš seznam")}
          </h2>
          <p className="mt-1 text-sm text-fg-subtle tabular">
            {locale === "cs" ? (
              formatCount(watchlist.length, locale, SAVED_TITLES)
            ) : (
              <>
                {watchlist.length} title{watchlist.length !== 1 ? "s" : ""} saved
              </>
            )}
          </p>
        </div>

        <Link
          href="/watchlist"
          prefetch={false}
          className="btn btn-ghost btn-sm group -mr-2 -mt-0.5 h-10 shrink-0"
        >
          {t("View all", "Zobrazit vše")}
          <ArrowRight
            className="size-4 transition-transform duration-300 ease-[var(--ease-out-expo)] group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        {/* Poster strip: the five latest saves, fanned like a hand of cards. */}
        <div className="flex shrink-0 -space-x-3 pl-0.5" aria-hidden="true">
          {recentItems.map((item, index) => {
            // 44px wide, so w92 covers a 2x screen. The w500 asked for before
            // was a full poster – nearly thirty times the pixels – per thumb.
            const posterUrl = item.posterPath
              ? getImageUrl(item.posterPath, "w92")
              : null;
            return (
              <div
                key={`${item.mediaType}-${item.id}`}
                className="relative h-[4.125rem] w-11 shrink-0 overflow-hidden rounded-lg bg-surface-2 shadow-[0_8px_18px_-8px_rgb(0_0_0/0.8)] ring-2 ring-surface"
                style={{ zIndex: recentItems.length - index }}
              >
                {posterUrl ? (
                  <Image
                    src={posterUrl}
                    alt={item.title}
                    width={44}
                    height={66}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="grid h-full w-full place-items-center text-fg-subtle">
                    {item.mediaType === "tv" ? (
                      <Tv className="size-4" />
                    ) : (
                      <Film className="size-4" />
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {watchlist.length > 5 && (
            <div className="relative grid h-[4.125rem] w-11 shrink-0 place-items-center rounded-lg bg-surface-3 ring-2 ring-surface">
              <span className="text-xs font-semibold text-fg-muted tabular">
                +{watchlist.length - 5}
              </span>
            </div>
          )}
        </div>

        {/* Stats */}
        <div className="flex flex-wrap gap-2">
          {movies.length > 0 && (
            <Link href="/watchlist" prefetch={false} className={statClass}>
              <Film className="size-4 text-fg-subtle" aria-hidden="true" />
              <span>
                <span className="font-semibold text-fg tabular">
                  {movies.length}
                </span>{" "}
                {pluralForm(movies.length, locale, MOVIES)}
              </span>
            </Link>
          )}
          {tvShows.length > 0 && (
            <Link href="/watchlist" prefetch={false} className={statClass}>
              <Tv className="size-4 text-fg-subtle" aria-hidden="true" />
              <span>
                <span className="font-semibold text-fg tabular">
                  {tvShows.length}
                </span>{" "}
                {pluralForm(tvShows.length, locale, TV_SHOWS)}
              </span>
            </Link>
          )}
          {watched.length > 0 && (
            <Link
              href="/watchlist#watched"
              prefetch={false}
              className={statClass}
            >
              <Eye className="size-4 text-success" aria-hidden="true" />
              <span>
                <span className="font-semibold text-fg tabular">
                  {watched.length}
                </span>{" "}
                {pluralForm(watched.length, locale, WATCHED)}
              </span>
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
