"use client";

import { Layers, Search, X } from "lucide-react";
import { StarIcon } from "@/components/icons";
import { ViewModeToggle } from "@/components/ViewModeToggle";
import { cn } from "@/lib/utils";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import type { Localized } from "@/i18n/locale";
import {
  SORT_LABELS,
  type WatchlistGrouping,
  type WatchlistPreferences,
  type WatchlistSort,
  type WatchlistTypeFilter,
} from "@/lib/watchlist-view";

const TYPE_OPTIONS: Array<{ value: WatchlistTypeFilter; label: Localized }> = [
  { value: "all", label: { en: "All", cs: "Vše" } },
  { value: "movie", label: { en: "Movies", cs: "Filmy" } },
  { value: "tv", label: { en: "TV", cs: "Seriály" } },
];

/**
 * Sort, filter and grouping for the watchlist.
 *
 * The controls are what turn a long list back into something usable, so they sit
 * above the list rather than behind a disclosure – "what can I watch tonight" is
 * the question the page is opened with.
 */
export function WatchlistControls({
  preferences,
  onChange,
  query,
  onQueryChange,
  counts,
  isCheckingAvailability,
}: {
  preferences: WatchlistPreferences;
  onChange: (next: WatchlistPreferences) => void;
  query: string;
  onQueryChange: (query: string) => void;
  counts: { all: number; movie: number; tv: number };
  isCheckingAvailability: boolean;
}) {
  const locale = useLocale();
  const t = useT();
  const grouped = preferences.grouping === "availability";

  return (
    <div className="mb-8 space-y-3 sm:mb-10">
      {/* The main bar: what to show, how to find it, in what order, as what.
          On a phone each takes a full row (the type filter, the search box,
          then sort beside the layout switch); from `sm` up they share one
          line and wrap only when the window runs out. */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        {/* Type filter – a segmented control */}
        <div
          role="group"
          aria-label={t("Filter by type", "Filtrovat podle typu")}
          className="flex w-full rounded-full bg-white/[0.05] p-1 ring-1 ring-inset ring-line sm:inline-flex sm:w-auto"
        >
          {TYPE_OPTIONS.map((option) => {
            const isActive = preferences.type === option.value;

            return (
              <button
                key={option.value}
                onClick={() => onChange({ ...preferences, type: option.value })}
                aria-pressed={isActive}
                className={cn(
                  "flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-medium transition-[background-color,color,box-shadow] duration-200 sm:flex-none",
                  isActive
                    ? "bg-surface-3 text-fg shadow-[0_1px_2px_rgb(0_0_0/0.4)]"
                    : "text-fg-muted hover:text-fg",
                )}
              >
                {option.label[locale]}
                <span
                  className={cn(
                    "tabular text-xs",
                    isActive ? "text-fg-muted" : "text-fg-subtle",
                  )}
                >
                  {counts[option.value]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Title search – the cheapest way through a list of eighty. */}
        <div className="relative w-full sm:w-auto sm:min-w-[13rem] sm:flex-1 lg:max-w-sm">
          <label htmlFor="watchlist-search" className="sr-only">
            {t("Search your list", "Hledat ve vašem seznamu")}
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-fg-subtle"
            aria-hidden="true"
          />
          <input
            id="watchlist-search"
            type="text"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={t("Search your list…", "Hledat ve vašem seznamu…")}
            className="field pl-11 pr-11"
          />
          {query && (
            <button
              onClick={() => onQueryChange("")}
              className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-fg-subtle transition-colors hover:bg-white/[0.08] hover:text-fg"
              aria-label={t("Clear search", "Vymazat hledání")}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Sort */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:flex-none">
          <label
            htmlFor="watchlist-sort"
            className="shrink-0 text-sm font-medium text-fg-subtle"
          >
            {t("Sort", "Řadit")}
          </label>
          <select
            id="watchlist-sort"
            value={preferences.sort}
            onChange={(event) =>
              onChange({
                ...preferences,
                sort: event.target.value as WatchlistSort,
              })
            }
            className="field min-w-0 text-sm sm:w-auto [&>option]:bg-surface-2"
          >
            {(Object.keys(SORT_LABELS) as WatchlistSort[]).map((sort) => (
              <option key={sort} value={sort}>
                {SORT_LABELS[sort][locale]}
              </option>
            ))}
          </select>
        </div>

        <ViewModeToggle className="shrink-0 lg:ml-auto" />
      </div>

      {/* Refinements: toggles, so chips. */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Availability grouping */}
        <button
          onClick={() =>
            onChange({
              ...preferences,
              grouping: (grouped
                ? "none"
                : "availability") as WatchlistGrouping,
            })
          }
          aria-pressed={grouped}
          className="chip h-10 px-4"
        >
          <Layers className="size-4" aria-hidden="true" />
          {t("Group by where to watch", "Seskupit podle dostupnosti")}
          {grouped && isCheckingAvailability && (
            <span
              className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
              aria-hidden="true"
            />
          )}
        </button>

        {/* Only what has been scored. Rating a title marks it watched, so
            without this the scores sit mixed in with everything else finished
            and there is no way to see the list as a list. */}
        <button
          onClick={() =>
            onChange({ ...preferences, ratedOnly: !preferences.ratedOnly })
          }
          aria-pressed={preferences.ratedOnly}
          className="chip h-10 px-4"
        >
          <StarIcon
            className={cn("size-4", preferences.ratedOnly && "fill-current")}
          />
          {t("Only what I rated", "Jen ohodnocené")}
        </button>
      </div>
    </div>
  );
}
