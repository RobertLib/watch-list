/**
 * The arrivals `scripts/prebuild.mjs` found, read where the pages are built.
 *
 * Server-only: it reads `.next/cache/catalog-news.json`. A build without a TMDB
 * token, or `next dev` before any `npm run build`, has none, and every "new
 * on" page then says it has nothing to show yet – and is `noindex`, so a page
 * a crawler finds empty is never one it was told to index.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Locale } from "@/i18n/locale";
import { snapshotImagePaths } from "./tmdb-image";
import type { PlatformArrival, PlatformNews } from "./platform-news";

interface RawRegion {
  updated?: unknown;
  region?: unknown;
  services?: Record<string, { since?: unknown; items?: unknown }>;
}

let cached: Partial<Record<Locale, RawRegion>> | null = null;

function read(): Partial<Record<Locale, RawRegion>> {
  if (!cached) {
    try {
      cached = JSON.parse(
        readFileSync(join(process.cwd(), ".next/cache/catalog-news.json"), "utf8"),
      );
    } catch {
      cached = {};
    }
  }
  return cached ?? {};
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function isArrival(value: unknown): value is PlatformArrival {
  if (value === null || typeof value !== "object") return false;
  const item = value as Partial<PlatformArrival>;
  return (
    typeof item.id === "number" &&
    typeof item.title === "string" &&
    typeof item.day === "string" &&
    DAY.test(item.day) &&
    (item.media_type === "movie" || item.media_type === "tv")
  );
}

/**
 * One service's arrivals in one tree's region, or `null` where the build
 * tracked none. Image paths are in the snapshot form, like every other
 * build-time payload (`snapshotImagePaths`).
 */
export function platformNews(platformSlug: string, locale: Locale): PlatformNews | null {
  const region = read()[locale];
  const service = region?.services?.[platformSlug];
  if (
    !region ||
    !service ||
    typeof region.updated !== "string" ||
    !DAY.test(region.updated) ||
    typeof region.region !== "string" ||
    typeof service.since !== "string" ||
    !DAY.test(service.since) ||
    !Array.isArray(service.items)
  ) {
    return null;
  }
  return {
    updated: region.updated,
    region: region.region,
    since: service.since,
    items: snapshotImagePaths(service.items.filter(isArrival)),
  };
}

/** For tests: forget what was read. */
export function resetPlatformNewsCache(): void {
  cached = null;
}
