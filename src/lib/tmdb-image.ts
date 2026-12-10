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
  return `https://image.tmdb.org/t/p/${size}${path}`;
}
