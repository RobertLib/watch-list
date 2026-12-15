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
  /** Newest first, at most `NEWS_LIMIT`. */
  items: PlatformArrival[];
}

/** The most titles one service's list holds: the script's `NEWS_LIMIT`. */
export const NEWS_LIMIT = 100;

/** How many days back a "new on" page reaches: the script's `NEWS_DAYS`. */
export const NEWS_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Whether a "new on" page lists enough to be indexed – the same bar as the
 * landings: a page with a handful of titles is thin, and one that has just
 * begun tracking lists none.
 */
export function isIndexableNews(news: PlatformNews | null): boolean {
  return news !== null && news.items.length >= MIN_INDEXABLE_LANDING_RESULTS;
}

/**
 * Whether the list stopped at `NEWS_LIMIT`. A service that added more over the
 * thirty days shows only its latest hundred – a busy one's may reach back a few
 * days – so its page says "the latest 100", never "everything in 30 days". A
 * list of exactly a hundred reads the same way, which is just as true.
 */
export function isCappedNews(news: PlatformNews | null): boolean {
  return news !== null && news.items.length >= NEWS_LIMIT;
}

/**
 * The days a "new on" page covers (`YYYY-MM-DD`, UTC): the `NEWS_DAYS` up to
 * the build's, but not before tracking began – nothing earlier could be seen to
 * arrive. A build that tracked nothing covers `today` alone.
 */
export function newsWindow(news: PlatformNews | null, today: string): { from: string; to: string } {
  if (!news) return { from: today, to: today };
  const start = new Date(Date.parse(`${news.updated}T00:00:00Z`) - (NEWS_DAYS - 1) * DAY_MS)
    .toISOString()
    .slice(0, 10);
  return { from: start > news.since ? start : news.since, to: news.updated };
}

/**
 * The month or months those days fall in, for the page's title: "December
 * 2026", "November–December 2026", "December 2026 – January 2027" (in Czech
 * „listopad–prosinec 2026“). The page is a rolling thirty days, not a calendar
 * month: on 2 January it is nearly all December, and naming it January's would
 * promise a search for January's arrivals what it does not have.
 */
export function formatNewsWindow(news: PlatformNews | null, locale: Locale, today: string): string {
  const { from, to } = newsWindow(news, today);
  if (from.slice(0, 7) === to.slice(0, 7)) return formatMonth(to, locale);
  if (from.slice(0, 4) !== to.slice(0, 4)) {
    return `${formatMonth(from, locale)} – ${formatMonth(to, locale)}`;
  }
  const month = new Intl.DateTimeFormat(locale === "cs" ? "cs-CZ" : "en-US", {
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${from}T00:00:00Z`));
  return `${month}–${formatMonth(to, locale)}`;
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
