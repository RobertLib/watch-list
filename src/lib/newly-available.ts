/**
 * "Newly streaming from your watchlist": titles on the visitor's list that a
 * streaming service added over the last thirty days.
 *
 * TMDB says where a title streams, not since when. The build does: it compares
 * each service's whole catalogue with the day before (`scripts/catalog-news.mjs`)
 * and publishes what arrived as ids and days, a file per region
 * (`/data/arrivals-us.json`, `/data/arrivals-cz.json`). Matching that against
 * a watchlist is one small static file instead of a TMDB read per saved title,
 * gives the day each title arrived, and has something to say on the first
 * visit, with nothing remembered from the last one.
 *
 * The build tracks two regions, each with its own tree's services: the US
 * (Hulu, Paramount+ …) and Czechia (Oneplay, Prima+ …). A visitor in any
 * other region is told nothing here.
 */

import type { Locale } from "@/i18n/locale";
import { INTL_LOCALE } from "@/i18n/locale";
import { landingPlatforms, type StreamingPlatform } from "./streaming-landing";
import type { WatchlistItem } from "./watchlist";

/** The regions the build tracks, and whose services it tracks in each. */
const TRACKED_REGIONS: Record<string, Locale> = { US: "en", CZ: "cs" };

/** How far back a title counts as new: the build's `NEWS_DAYS`. */
export const NEW_FOR_DAYS = 30;

/** Beyond this the strip stops being news and starts being a second list. */
const MAX_SHOWN = 12;

const DAY_MS = 24 * 60 * 60 * 1000;

type IdDay = [id: number, day: number];

export interface ArrivalIndex {
  v: 1;
  region: string;
  /** `YYYY-MM-DD`: the build's day. */
  updated: string;
  /** Per service slug, `[id, day]` – days are UTC days since 1970. */
  services: Record<string, { movie: IdDay[]; tv: IdDay[] }>;
}

export interface NewlyAvailableTitle {
  item: WatchlistItem;
  /** `YYYY-MM-DD` it arrived – the latest, if on more than one service. */
  day: string;
  /** Where, in the services' own order. */
  platforms: StreamingPlatform[];
}

export function isTrackedRegion(region: string): boolean {
  return region in TRACKED_REGIONS;
}

export function arrivalsUrl(region: string): string | null {
  return isTrackedRegion(region) ? `/data/arrivals-${region.toLowerCase()}.json` : null;
}

function isIdDays(value: unknown): value is IdDay[] {
  return (
    Array.isArray(value) &&
    value.every(
      (entry) =>
        Array.isArray(entry) &&
        entry.length === 2 &&
        Number.isInteger(entry[0]) &&
        Number.isInteger(entry[1]),
    )
  );
}

export function isArrivalIndex(value: unknown, region: string): value is ArrivalIndex {
  if (!value || typeof value !== "object") return false;
  const index = value as Partial<ArrivalIndex>;
  if (index.v !== 1 || index.region !== region || typeof index.updated !== "string") return false;
  if (!index.services || typeof index.services !== "object") return false;
  return Object.values(index.services).every(
    (service) => !!service && isIdDays(service.movie) && isIdDays(service.tv),
  );
}

/**
 * The region's arrivals, or null: a region the build does not track, a build
 * without TMDB (development, CI) that published none, or anything else that
 * fails. Nothing on the page depends on it, so a failure is silence.
 */
export async function loadArrivalIndex(
  region: string,
  signal?: AbortSignal,
): Promise<ArrivalIndex | null> {
  const url = arrivalsUrl(region);
  if (!url) return null;
  try {
    const response = await fetch(url, { signal });
    if (!response.ok) return null;
    const index: unknown = await response.json();
    return isArrivalIndex(index, region) ? index : null;
  } catch (error) {
    if (signal?.aborted) throw error;
    return null;
  }
}

function dayString(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

function dayNumber(date: string): number {
  return Math.floor(Date.parse(`${date}T00:00:00Z`) / DAY_MS);
}

/**
 * The saved titles a service added in the last `NEW_FOR_DAYS`, newest first.
 *
 * Counted back from today – or from the index's day, where a visitor's clock
 * runs behind it: the file is only as fresh as the last deploy, and deploys
 * can stop – a failing build, a schedule GitHub paused – while the file stays
 * up. Counted from its own day, a month-old file would go on calling
 * month-old arrivals new; counted from today, it falls silent.
 *
 * With platforms chosen in settings, only those count: a film that came to
 * Hulu is no news to somebody without Hulu. With none chosen, every service
 * the region tracks does. Titles already watched are left out.
 */
export function newlyAvailable(
  index: ArrivalIndex,
  watchlist: readonly WatchlistItem[],
  selectedProviderIds: readonly number[],
  isWatched: (item: WatchlistItem) => boolean = () => false,
  now: Date = new Date(),
): NewlyAvailableTitle[] {
  const locale = TRACKED_REGIONS[index.region];
  if (!locale) return [];
  const selected = new Set(selectedProviderIds);
  const platforms = landingPlatforms(locale).filter(
    (platform) =>
      selected.size === 0 ||
      [platform.id, ...(platform.alternateIds ?? [])].some((id) => selected.has(id)),
  );
  const today = Math.floor(now.getTime() / DAY_MS);
  const fileDay = dayNumber(index.updated);
  const oldest = (Number.isNaN(fileDay) ? today : Math.max(fileDay, today)) - NEW_FOR_DAYS;

  const arrived = new Map<string, { day: number; platforms: StreamingPlatform[] }>();
  for (const platform of platforms) {
    const service = index.services[platform.slug];
    if (!service) continue;
    for (const kind of ["movie", "tv"] as const) {
      for (const [id, day] of service[kind]) {
        if (day <= oldest) continue;
        const key = `${kind}-${id}`;
        const entry = arrived.get(key) ?? { day, platforms: [] };
        entry.day = Math.max(entry.day, day);
        entry.platforms.push(platform);
        arrived.set(key, entry);
      }
    }
  }

  const titles: NewlyAvailableTitle[] = [];
  for (const item of watchlist) {
    const entry = arrived.get(`${item.mediaType}-${item.id}`);
    if (!entry || isWatched(item)) continue;
    titles.push({ item, day: dayString(entry.day), platforms: entry.platforms });
  }
  return titles
    .sort((a, b) => b.day.localeCompare(a.day) || b.item.addedAt.localeCompare(a.item.addedAt))
    .slice(0, MAX_SHOWN);
}

/** "Dec 15" / "15. 12." – the year is always this one or the last month's. */
export function formatArrivalDay(day: string, locale: Locale): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(INTL_LOCALE[locale], {
    day: "numeric",
    month: locale === "cs" ? "numeric" : "short",
    timeZone: "UTC",
  });
}
