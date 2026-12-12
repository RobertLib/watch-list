import { describe, expect, it } from "vitest";
import {
  snapshotImagePaths,
  getImageUrl,
  getImageUrlOrNull,
  type ImageSize,
} from "./tmdb-image";

/**
 * `next.config.ts` sets `unoptimized`, so there is no optimiser between these
 * strings and the network: the size named here is the size the browser
 * downloads. That makes a wrong segment a bandwidth bug rather than a cosmetic
 * one, and it is why the two functions are pinned separately – they differ in
 * exactly the way their callers depend on, which is what a missing path
 * produces.
 */
describe("getImageUrlOrNull", () => {
  it("builds a CDN URL at the size it was asked for", () => {
    expect(getImageUrlOrNull("/poster.jpg", "w92")).toBe(
      "https://image.tmdb.org/t/p/w92/poster.jpg",
    );
    expect(getImageUrlOrNull("/poster.jpg", "original")).toBe(
      "https://image.tmdb.org/t/p/original/poster.jpg",
    );
  });

  it("defaults to w500", () => {
    expect(getImageUrlOrNull("/poster.jpg")).toBe(
      "https://image.tmdb.org/t/p/w500/poster.jpg",
    );
  });

  // The daily puzzle steps up through the narrow sizes to sharpen its still, so
  // a size quietly dropped from the union would break the game rather than just
  // serve a larger file.
  it("serves every size the puzzle steps through", () => {
    for (const size of ["w92", "w154", "w185", "w300", "w500"] as const) {
      expect(getImageUrlOrNull("/still.jpg", size)).toBe(
        `https://image.tmdb.org/t/p/${size}/still.jpg`,
      );
    }
  });

  // A call site picks the narrowest size that covers its box at 2x, and that
  // is often one only some image types list: w342 for posters, h632 for
  // profiles, w45 for logos. The `satisfies` is the real check – a size missing
  // from the union fails the type check rather than this assertion.
  it("names every size TMDB serves", () => {
    const sizes = [
      "w45", "w92", "w154", "w185", "w300", "w342", "w500", "w780", "w1280",
      "h632", "original",
    ] as const satisfies readonly ImageSize[];

    for (const size of sizes) {
      expect(getImageUrlOrNull("/image.jpg", size)).toBe(
        `https://image.tmdb.org/t/p/${size}/image.jpg`,
      );
    }
  });

  it("answers null for a missing path, so a caller can omit the field", () => {
    expect(getImageUrlOrNull(null)).toBeNull();
    expect(getImageUrlOrNull(undefined)).toBeNull();
    expect(getImageUrlOrNull("")).toBeNull();
  });
});

describe("getImageUrl", () => {
  it("agrees with getImageUrlOrNull whenever there is a path", () => {
    expect(getImageUrl("/poster.jpg", "w780")).toBe(
      getImageUrlOrNull("/poster.jpg", "w780"),
    );
  });

  /**
   * The whole reason both exist. Structured data and the puzzle board have to
   * leave the image out rather than stand a placeholder in for it – a `data:`
   * URI in a JSON-LD `image` field is worse than no field at all – so the
   * substitution must stay on this side of the pair only.
   */
  it("substitutes an inline placeholder where the other returns null", () => {
    const placeholder = getImageUrl(null);

    expect(placeholder.startsWith("data:image/svg+xml,")).toBe(true);
    expect(getImageUrl("")).toBe(placeholder);
    expect(getImageUrlOrNull(null)).toBeNull();
  });
});

/**
 * Snapshots carry their image paths as `tmdb:<file>`, because a bare
 * `/abc.jpg` serialised into a page reads as a path on this site – and
 * Googlebot fetched hundreds of those, every one a 404. The helpers above have
 * to size either form the same.
 */
describe("snapshotImagePaths", () => {
  it("rewrites every TMDB image path, under any key and at any depth", () => {
    const snapshot = snapshotImagePaths({
      poster_path: "/kqjL17yufvn9OVLyXYpvtyrFfak.jpg",
      posterPath: "/a-b_c.png",
      images: { backdrops: [{ file_path: "/still.webp" }] },
      production_companies: [{ logo_path: "/logo.svg" }],
    });

    expect(snapshot).toEqual({
      poster_path: "tmdb:kqjL17yufvn9OVLyXYpvtyrFfak.jpg",
      posterPath: "tmdb:a-b_c.png",
      images: { backdrops: [{ file_path: "tmdb:still.webp" }] },
      production_companies: [{ logo_path: "tmdb:logo.svg" }],
    });
  });

  // Nothing in it may resolve to a URL on this site, which is the whole point.
  it("leaves no path a crawler could resolve against the page", () => {
    const rewritten = snapshotImagePaths("/kqjL17yufvn9OVLyXYpvtyrFfak.jpg");
    const resolved = new URL(rewritten, "https://www.watch-list.me/movie/x-1");

    expect(resolved.origin).not.toBe("https://www.watch-list.me");
  });

  it("leaves every other value alone", () => {
    const data = {
      title: "Fight Club",
      href: "/movie/fight-club-550",
      empty: null,
      missing: undefined,
      id: 550,
      adult: false,
      date: "1999-10-15",
      note: "/not an image.jpg",
    };

    expect(snapshotImagePaths(data)).toEqual(data);
    expect(snapshotImagePaths(null)).toBeNull();
    expect(snapshotImagePaths(["/a.jpg", 1])).toEqual(["tmdb:a.jpg", 1]);
  });

  it("sizes a snapshot path exactly as TMDB's own", () => {
    const rewritten = snapshotImagePaths("/poster.jpg");

    for (const size of ["w92", "w342", "w1280", "original"] as const) {
      expect(getImageUrlOrNull(rewritten, size)).toBe(
        getImageUrlOrNull("/poster.jpg", size),
      );
    }
    expect(getImageUrl(rewritten, "w185")).toBe(
      "https://image.tmdb.org/t/p/w185/poster.jpg",
    );
  });
});
