/**
 * Which titles have a prerendered page of their own – `/movie/<slug>` rather
 * than `/movie?id=<slug>` – and under which slug.
 *
 * The list is settled before the build compiles anything (`scripts/prebuild.mjs`
 * writes it, `next.config.ts` inlines it as `PRERENDERED_TITLE_IDS`), so this
 * module answers the same in the build and in the browser. That matters because
 * `routes.ts` asks it for every title link: the prerendered HTML and the
 * hydrating browser have to build the same href, or React finds markup it did
 * not write.
 *
 * The id alone does not say whether a link reaches the page: the file is written
 * under the slug the build made from the title's name that day, and a link built
 * from a name stored earlier – a watchlist entry saved before TMDB renamed the
 * film – names a file that does not exist. So each id carries a short hash of
 * its slug, and a link takes the path only when its own slug hashes the same.
 * Two base-36 characters are 1,296 values: a renamed title is told apart from
 * the build's name all but once in 1,296, and that once costs what every
 * mismatch used to – a 404 that `LegacyPathRedirect` sends on to the query page.
 *
 * The encoding is compact because it ships in the bundle: per kind, the titles
 * sorted by id, each as the base-36 gap from the previous id followed by its
 * two-character slug hash, joined by `.`, and the three kinds joined by `|` in
 * the order of `KINDS`. About 1,200 titles come to roughly six kilobytes.
 */

import type { Locale } from "@/i18n/locale";
import { createSlug } from "./utils";

export type PrerenderedKind = "movie" | "tv" | "person";

export const KINDS: readonly PrerenderedKind[] = ["movie", "tv", "person"];

export interface PrerenderedEntry {
  id: number;
  slug: string;
  /** The name TMDB gives the title now, where the build read it. */
  name?: string;
}

const HASH_WIDTH = 2;
const HASH_SPACE = 36 ** HASH_WIDTH;

/**
 * A slug's fingerprint: FNV-1a over its UTF-16 code units, folded into
 * `HASH_WIDTH` base-36 characters. Deterministic in Node and every browser,
 * which is all the build and the hydrating page need to agree on.
 */
export function slugHash(slug: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < slug.length; i++) {
    hash ^= slug.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return ((hash >>> 0) % HASH_SPACE).toString(36).padStart(HASH_WIDTH, "0");
}

/** Titles → the `PRERENDERED_TITLE_IDS` string. Used by `next.config.ts`. */
export function encodePrerenderedTitles(
  titles: Record<PrerenderedKind, readonly PrerenderedEntry[]>,
): string {
  return KINDS.map((kind) => {
    // One entry per id, the first one listed – as `prebuild.mjs` keeps them.
    const byId = new Map<number, string>();
    for (const { id, slug } of titles[kind]) {
      if (!byId.has(id)) byId.set(id, slug);
    }

    let previous = 0;
    return [...byId]
      .sort(([a], [b]) => a - b)
      .map(([id, slug]) => {
        const gap = id - previous;
        previous = id;
        return `${gap.toString(36)}${slugHash(slug)}`;
      })
      .join(".");
  }).join("|");
}

/** The string → each kind's ids, mapped to the hash of the slug built for each. */
export function decodePrerenderedTitles(
  encoded: string,
): Record<PrerenderedKind, Map<number, string>> {
  const parts = encoded.split("|");
  return Object.fromEntries(
    KINDS.map((kind, index) => {
      let previous = 0;
      const titles = new Map<number, string>();
      for (const entry of (parts[index] ?? "").split(".")) {
        if (entry.length <= HASH_WIDTH) continue;
        previous += parseInt(entry.slice(0, -HASH_WIDTH), 36);
        titles.set(previous, entry.slice(-HASH_WIDTH));
      }
      return [kind, titles];
    }),
  ) as Record<PrerenderedKind, Map<number, string>>;
}

/**
 * One decoded list per language. The Czech tree prerenders its own, smaller
 * set of titles under slugs made from their Czech names (`klub-rvacu-550`), so
 * it has a list of its own – `PRERENDERED_TITLE_IDS_CS` – read the same way.
 */
const decoded: Partial<
  Record<
    Locale,
    { raw: string; titles: Record<PrerenderedKind, Map<number, string>> }
  >
> = {};

/**
 * Whether the build wrote a page of its own for this title, under this slug.
 *
 * `slug` is the whole path segment – `fight-club-550`, or a bare `12345` for a
 * name with no Latin letters in it, which is what `createSlug` makes of one.
 */
export function hasPrerenderedPage(
  kind: PrerenderedKind,
  id: number,
  slug: string,
  locale: Locale = "en",
): boolean {
  // Read literally, every time: the bundler replaces this exact expression, and
  // a test can stub the variable between calls.
  const raw =
    (locale === "cs"
      ? process.env.PRERENDERED_TITLE_IDS_CS
      : process.env.PRERENDERED_TITLE_IDS) ?? "";
  const entry = decoded[locale];
  const titles =
    entry?.raw === raw
      ? entry.titles
      : (decoded[locale] = { raw, titles: decodePrerenderedTitles(raw) }).titles;
  const hash = titles[kind].get(id);
  return hash !== undefined && hash === slugHash(slug);
}

/**
 * The published titles TMDB has renamed since: the slug each one's page is
 * written under, in full, where it is no longer the slug its current name
 * makes. Used by `next.config.ts`, inlined as `RENAMED_TITLE_SLUGS`.
 *
 * A page keeps the slug it was first published under for good
 * (`scripts/published-titles.mjs`): an address that moves is a 404, and a page
 * a search engine starts over on. But links are built from a name, and the
 * name TMDB gives now makes another slug, whose hash the list above does not
 * know – so every link to a renamed title went to the `noindex` query page
 * rather than to the page the sitemap lists. These few slugs travel whole, so
 * a link from any slug of the title can reach its page (`prerenderedPageSlug`).
 *
 * Known only for an entry whose current name the build read, which the
 * prebuild does for every title and person it keeps; a title renamed after a
 * build is caught by the next. Each slug ends in its id, or is the bare id, so
 * the slugs alone are the encoding: per kind joined by `.`, the kinds by `|`
 * in the order of `KINDS`. Empty on most builds, and a few dozen bytes per
 * renamed title on the rest.
 */
export function encodeRenamedSlugs(
  titles: Record<PrerenderedKind, readonly PrerenderedEntry[]>,
): string {
  return KINDS.map((kind) => {
    // One entry per id, the first one listed, as `encodePrerenderedTitles`.
    const seen = new Set<number>();
    const renamed: string[] = [];
    for (const { id, slug, name } of titles[kind]) {
      if (seen.has(id)) continue;
      seen.add(id);
      if (typeof name !== "string" || slugId(slug) !== id) continue;
      if (createSlug(name, id) !== slug) renamed.push(slug);
    }
    return renamed.join(".");
  }).join("|");
}

/** A slug as `createSlug` makes them – `fight-club-550` or a bare `550` – to its id. */
function slugId(slug: string): number | null {
  const id = /^(?:[a-z0-9]+(?:-[a-z0-9]+)*-)?([1-9][0-9]*)$/.exec(slug)?.[1];
  return id !== undefined && Number.isSafeInteger(Number(id)) ? Number(id) : null;
}

/** The string → each kind's renamed ids, mapped to the slug the page is under. */
export function decodeRenamedSlugs(
  encoded: string,
): Record<PrerenderedKind, Map<number, string>> {
  const parts = encoded.split("|");
  return Object.fromEntries(
    KINDS.map((kind, index) => {
      const slugs = new Map<number, string>();
      for (const slug of (parts[index] ?? "").split(".")) {
        const id = slugId(slug);
        if (id !== null && !slugs.has(id)) slugs.set(id, slug);
      }
      return [kind, slugs];
    }),
  ) as Record<PrerenderedKind, Map<number, string>>;
}

const decodedRenamed: Partial<
  Record<Locale, { raw: string; slugs: Record<PrerenderedKind, Map<number, string>> }>
> = {};

/**
 * The slug the build wrote this title's page under, or null where it wrote
 * none – for a link built from `slug`, which is the title's slug from
 * whichever name the caller has: TMDB's current one, or one saved earlier.
 *
 * A published title TMDB has renamed answers with the slug it was published
 * under, whatever the caller's (`encodeRenamedSlugs`). Any other answers with
 * `slug` itself where that is the slug its page was written under, by its
 * hash, as `hasPrerenderedPage`.
 */
export function prerenderedPageSlug(
  kind: PrerenderedKind,
  id: number,
  slug: string,
  locale: Locale = "en",
): string | null {
  const raw =
    (locale === "cs"
      ? process.env.RENAMED_TITLE_SLUGS_CS
      : process.env.RENAMED_TITLE_SLUGS) ?? "";
  const entry = decodedRenamed[locale];
  const slugs =
    entry?.raw === raw
      ? entry.slugs
      : (decodedRenamed[locale] = { raw, slugs: decodeRenamedSlugs(raw) }).slugs;
  const renamed = slugs[kind].get(id);
  // Checked against the list as well: a page that is not in it is not there.
  if (renamed !== undefined && hasPrerenderedPage(kind, id, renamed, locale)) {
    return renamed;
  }
  return hasPrerenderedPage(kind, id, slug, locale) ? slug : null;
}

/**
 * Which of those titles also have a "movies like this" page – `/movies-like/
 * <slug>`, `/shows-like/<slug>`.
 *
 * Not all of them: that page is worth building for the titles people ask the
 * question about, and each one is disk the title pages are already competing
 * for (see `LIKE_PAGE_LIMITS`). So it is a second list, inlined beside the
 * first as `LIKE_PAGE_TITLE_IDS`: per kind, the ids sorted, each as the base-36
 * gap from the one before, joined by `.`; films then series, joined by `|`.
 * No slug hash of its own – a like page is written under the title page's slug,
 * so the question is asked only once that one has answered yes.
 */
export type LikePageKind = "movie" | "tv";

export const LIKE_PAGE_KINDS: readonly LikePageKind[] = ["movie", "tv"];

/** Ids → the `LIKE_PAGE_TITLE_IDS` string. Used by `next.config.ts`. */
export function encodeLikePageIds(
  ids: Record<LikePageKind, readonly number[]>,
): string {
  return LIKE_PAGE_KINDS.map((kind) => {
    let previous = 0;
    return [...new Set(ids[kind])]
      .sort((a, b) => a - b)
      .map((id) => {
        const gap = id - previous;
        previous = id;
        return gap.toString(36);
      })
      .join(".");
  }).join("|");
}

export function decodeLikePageIds(
  encoded: string,
): Record<LikePageKind, Set<number>> {
  const parts = encoded.split("|");
  return Object.fromEntries(
    LIKE_PAGE_KINDS.map((kind, index) => {
      let previous = 0;
      const ids = new Set<number>();
      for (const entry of (parts[index] ?? "").split(".")) {
        const gap = parseInt(entry, 36);
        if (!Number.isSafeInteger(gap) || gap <= 0) continue;
        previous += gap;
        ids.add(previous);
      }
      return [kind, ids];
    }),
  ) as Record<LikePageKind, Set<number>>;
}

const decodedLikePages: Partial<
  Record<Locale, { raw: string; ids: Record<LikePageKind, Set<number>> }>
> = {};

/**
 * Whether the build wrote a "like this" page for this title, under this slug.
 * False for a slug the title page was not written under, for the same reason
 * `hasPrerenderedPage` is: the file is named by the slug.
 */
export function hasLikePage(
  kind: LikePageKind,
  id: number,
  slug: string,
  locale: Locale = "en",
): boolean {
  if (!hasPrerenderedPage(kind, id, slug, locale)) return false;
  const raw =
    (locale === "cs"
      ? process.env.LIKE_PAGE_TITLE_IDS_CS
      : process.env.LIKE_PAGE_TITLE_IDS) ?? "";
  const entry = decodedLikePages[locale];
  const ids =
    entry?.raw === raw
      ? entry.ids
      : (decodedLikePages[locale] = { raw, ids: decodeLikePageIds(raw) }).ids;
  return ids[kind].has(id);
}
