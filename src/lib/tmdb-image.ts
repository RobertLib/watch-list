/**
 * Poster and backdrop URLs.
 *
 * Kept apart from `tmdb.ts` because it is pure string building with no transport
 * behind it: a component that only needs a poster URL should not pull in the
 * TMDB client, its cache and its token to get one.
 */

// Every size TMDB's CDN serves – the union of what its `/configuration` lists
// per image type:
//
//   poster    w92 w154 w185 w342 w500 w780 original
//   backdrop  w300 w780 w1280 original
//   still     w92 w185 w300 original
//   profile   w45 w185 h632 original
//   logo      w45 w92 w154 w185 w300 w500 original
//
// It matters which one is named because `next.config.ts` sets `unoptimized`, so
// whatever is asked for here is what the browser downloads – a 40px-wide
// thumbnail pointing at `w500` fetches the full poster. Nor can a call site hand
// the choice to the browser: `next/image` drops `srcSet` and `sizes` in that
// mode, so the one URL named is the only one there is. Pick the narrowest size
// at least twice the rendered CSS width, for a 2x screen.
//
// The narrow ones are not decoration: the daily puzzle steps up through them to
// sharpen its image, and a downscaled image has genuinely lost the detail rather
// than merely having CSS blur laid over it.
export type ImageSize =
  | "w45"
  | "w92"
  | "w154"
  | "w185"
  | "w300"
  | "w342"
  | "w500"
  | "w780"
  | "w1280"
  | "h632"
  | "original";

const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p/";

/**
 * How a snapshot writes a TMDB image: `tmdb:kqjL17yufvn9OVLyXYpvtyrFfak.jpg`
 * (see `snapshotImagePaths`). A URI of its own scheme, so nothing resolves it
 * against this site, and four bytes longer than TMDB's own `/…` form.
 */
const SNAPSHOT_SCHEME = "tmdb:";

/**
 * TMDB's own form of an image, `/kqjL17yufvn9OVLyXYpvtyrFfak.jpg`: what every
 * `*_path` field holds and what `getImageUrlOrNull` puts a size in front of.
 */
const TMDB_IMAGE_FILE = /^\/[A-Za-z0-9_-]+\.(?:jpe?g|png|svg|webp)$/;

const PLACEHOLDER =
  "data:image/svg+xml,%3Csvg width='300' height='450' xmlns='http://www.w3.org/2000/svg'%3E%3Crect width='100%25' height='100%25' fill='%231c1a17'/%3E%3Cg transform='translate(114 189) scale(3)' fill='none' stroke='%234d4943' stroke-width='1.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3' y='3' width='18' height='18' rx='2'/%3E%3Cpath d='M7 3v18M3 7.5h4M3 12h18M3 16.5h4M17 3v18M17 7.5h4M17 16.5h4'/%3E%3C/g%3E%3C/svg%3E";

export function getImageUrl(
  path: string | null,
  size: ImageSize = "w500",
): string {
  return getImageUrlOrNull(path, size) ?? PLACEHOLDER;
}

/**
 * The same URL, but null when TMDB has no image.
 *
 * For the callers that have to *omit* the image rather than stand a placeholder
 * in for it – structured data, where a `data:` URI in an `image` field is worse
 * than no field at all, and the daily puzzle, whose board has its own empty
 * state.
 */
export function getImageUrlOrNull(
  path: string | null | undefined,
  size: ImageSize = "w500",
): string | null {
  if (!path) return null;
  return `${TMDB_IMAGE_BASE}${size}${imageFile(path)}`;
}

/**
 * The `/<file>` part of an image, whether it is TMDB's own path or the form a
 * snapshot carries.
 */
function imageFile(path: string): string {
  return path.startsWith(SNAPSHOT_SCHEME)
    ? `/${path.slice(SNAPSHOT_SCHEME.length)}`
    : path;
}

/**
 * A build-time snapshot with every TMDB image path in it rewritten as
 * `tmdb:<file>`.
 *
 * The snapshots are serialised into each prerendered page for the browser to
 * hydrate from, and a bare `"/kqjL17yufvn9OVLyXYpvtyrFfak.jpg"` there reads
 * like a path on this site. Googlebot reads it that way: it fetched those
 * "images" from www.watch-list.me by the hundred, and they were a fifth of all
 * its requests to the site – every one a 404, every one crawl budget the pages
 * did not get. A `tmdb:` URI is not a path anywhere, and `getImageUrlOrNull`
 * sizes it exactly as before.
 *
 * Why not the full `https://image.tmdb.org/t/p/original/…` URL: there are
 * three quarters of a million image paths in a build, and 34 more bytes each
 * took the export past the 900 MB `scripts/postbuild.mjs` allows. This costs
 * four bytes each.
 *
 * Every string that has TMDB's image shape is converted, under whatever key –
 * `poster_path`, `posterPath`, `file_path`, `logo_path` alike.
 */
export function snapshotImagePaths<T>(value: T): T {
  if (typeof value === "string") {
    return (
      TMDB_IMAGE_FILE.test(value)
        ? `${SNAPSHOT_SCHEME}${value.slice(1)}`
        : value
    ) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => snapshotImagePaths(item)) as T;
  }
  if (value !== null && typeof value === "object") {
    if (Object.getPrototypeOf(value) !== Object.prototype) return value;
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, snapshotImagePaths(item)]),
    ) as T;
  }
  return value;
}
