/**
 * What a streaming service added lately, as the build found it – the data
 * behind `/streaming/<service>/new` and the "new on" row of a service's hub.
 *
 * `scripts/catalog-news.mjs` works it out in the prebuild, by comparing each
 * service's catalogue with the one the live site published the day before;
 * `platform-news-server.ts` reads what it wrote. This module is the shape of
 * it, and the helpers both the server and the pages use.
 */

import type { Locale } from "@/i18n/locale";
import type { MediaItem } from "@/types/tmdb";
import { MIN_INDEXABLE_LANDING_RESULTS } from "./streaming-landing";

/** A title, and the day (UTC, `YYYY-MM-DD`) the service was first seen with it. */
export interface PlatformArrival extends MediaItem {
  day: string;
}

export interface PlatformNews {
  /** The day the build read the catalogues on. */
  updated: string;
  /** The region they were read for: `US`, `CZ`. */
  region: string;
  /** The first day this service's catalogue was tracked. */
  since: string;
  /** Newest first, at most `NEWS_LIMIT` (see the script). */
  items: PlatformArrival[];
}

/**
 * Whether a "new on" page lists enough to be indexed – the same bar as the
 * landings: a page with a handful of titles is thin, and one that has just
 * begun tracking lists none.
 */
export function isIndexableNews(news: PlatformNews | null): boolean {
  return news !== null && news.items.length >= MIN_INDEXABLE_LANDING_RESULTS;
}

/** The arrivals grouped by day, newest day first, each day in list order. */
export function arrivalsByDay(
  items: readonly PlatformArrival[],
): { day: string; items: PlatformArrival[] }[] {
  const days = new Map<string, PlatformArrival[]>();
  for (const item of items) {
    const list = days.get(item.day);
    if (list) list.push(item);
    else days.set(item.day, [item]);
  }
  return [...days.entries()]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([day, list]) => ({ day, items: list }));
}

/**
 * A `YYYY-MM-DD` day as a page prints it – "15 December", „15. prosince“ –
 * with the year only where asked. Read as a UTC day, which is what it is: in
 * any other zone the same instant can be the day before.
 */
export function formatDay(day: string, locale: Locale, withYear = false): string {
  return new Intl.DateTimeFormat(locale === "cs" ? "cs-CZ" : "en-GB", {
    day: "numeric",
    month: "long",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(new Date(`${day}T00:00:00Z`));
}

/** "December 2026", „prosinec 2026“: the month a day falls in, for a title. */
export function formatMonth(day: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "cs" ? "cs-CZ" : "en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${day}T00:00:00Z`));
}
