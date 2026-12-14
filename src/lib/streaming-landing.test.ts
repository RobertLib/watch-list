import { describe, expect, it } from "vitest";
import {
  STREAMING_LANDING_PLATFORMS,
  findStreamingPlatform,
  landingPlatforms,
  onPlatform,
  streamingPlatformProviderFilter,
} from "./streaming-landing";
import { LOCALES } from "@/i18n/locale";

/**
 * These slugs are URL segments on indexable pages, which makes the table's
 * invariants load-bearing rather than tidy: a duplicate slug is two landing
 * pages competing for one address, and a slug needing escaping is a canonical
 * that disagrees with the link pointing at it.
 */
describe("STREAMING_LANDING_PLATFORMS", () => {
  it("has a unique slug per platform", () => {
    const slugs = STREAMING_LANDING_PLATFORMS.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("has a unique TMDB id per platform", () => {
    const ids = STREAMING_LANDING_PLATFORMS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("uses slugs that survive a URL unescaped", () => {
    for (const { slug } of STREAMING_LANDING_PLATFORMS) {
      expect(slug, slug).toMatch(/^[a-z0-9-]+$/);
      expect(encodeURIComponent(slug)).toBe(slug);
    }
  });

  it("names every platform", () => {
    for (const { name, id } of STREAMING_LANDING_PLATFORMS) {
      expect(name.trim().length, `provider ${id}`).toBeGreaterThan(0);
    }
  });

  /**
   * The set is deliberately small: what keeps "action movies on Netflix" from
   * reading as a doorway page is that only a handful of genuinely distinct
   * combinations exist. A table grown to every provider TMDB returns is the
   * failure mode the module's own comment warns against, so the cap is asserted
   * rather than left to review.
   */
  it("stays small enough not to read as doorway pages", () => {
    expect(STREAMING_LANDING_PLATFORMS.length).toBeLessThanOrEqual(10);
  });
});

/**
 * Each tree counts its landings in its own region, so each offers the services
 * that region has. A service listed for the wrong tree is a set of pages with
 * nothing on them – linked from every genre page there all the same.
 */
describe("landingPlatforms", () => {
  const slugs = (locale: "en" | "cs") => landingPlatforms(locale).map((p) => p.slug);

  it("offers the US services in English and the Czech ones in Czech", () => {
    expect(slugs("en")).toEqual([
      "netflix",
      "disney-plus",
      "prime-video",
      "hbo-max",
      "apple-tv-plus",
      "hulu",
      "paramount-plus",
    ]);
    expect(slugs("cs")).toEqual([
      "netflix",
      "disney-plus",
      "prime-video",
      "hbo-max",
      "apple-tv-plus",
      "oneplay",
      "prima-plus",
    ]);
  });

  it("leaves no platform without a tree", () => {
    const offered = new Set(LOCALES.flatMap((locale) => slugs(locale)));
    expect(STREAMING_LANDING_PLATFORMS.filter((p) => !offered.has(p.slug))).toEqual([]);
  });

  // Every platform a tree adds is one more landing per genre and per mood with
  // platforms – a hundred-odd pages against the export's size budget.
  it("keeps each tree's set as small as the whole table's", () => {
    for (const locale of LOCALES) {
      expect(landingPlatforms(locale).length, locale).toBeLessThanOrEqual(8);
    }
  });
});

describe("streamingPlatformProviderFilter", () => {
  it("includes both regional Prime Video IDs with OR semantics", () => {
    expect(streamingPlatformProviderFilter(findStreamingPlatform("prime-video")!)).toBe("9|119");
  });

  it("keeps the single provider filter for platforms without regional aliases", () => {
    expect(streamingPlatformProviderFilter(findStreamingPlatform("netflix")!)).toBe("8");
  });
});

describe("findStreamingPlatform", () => {
  it("finds a platform by its slug", () => {
    expect(findStreamingPlatform("netflix")).toMatchObject({
      id: 8,
      slug: "netflix",
      name: "Netflix",
    });
  });

  it("says where a platform streams in either language", () => {
    const netflix = findStreamingPlatform("netflix")!;
    const disney = findStreamingPlatform("disney-plus")!;
    expect(onPlatform(netflix, "en")).toBe("on Netflix");
    // Czech declines the one brand that takes it, and leaves the rest alone.
    expect(onPlatform(netflix, "cs")).toBe("na Netflixu");
    expect(onPlatform(disney, "cs")).toBe("na Disney+");
  });

  it("answers undefined for a slug it does not serve", () => {
    // The static export has no route for these, so the page has to 404 rather
    // than render an empty listing.
    expect(findStreamingPlatform("britbox")).toBeUndefined();
    expect(findStreamingPlatform("")).toBeUndefined();
    expect(findStreamingPlatform("NETFLIX")).toBeUndefined();
  });

  it("finds only a tree's own platforms when given its locale", () => {
    expect(findStreamingPlatform("oneplay", "cs")?.id).toBe(2536);
    expect(findStreamingPlatform("oneplay", "en")).toBeUndefined();
    expect(findStreamingPlatform("hulu", "en")?.id).toBe(15);
    expect(findStreamingPlatform("hulu", "cs")).toBeUndefined();
    expect(findStreamingPlatform("netflix", "cs")?.id).toBe(8);
    // Without a locale, any landing at all – the table as it is.
    expect(findStreamingPlatform("oneplay")?.id).toBe(2536);
  });

  it("resolves every slug in the table", () => {
    for (const platform of STREAMING_LANDING_PLATFORMS) {
      expect(findStreamingPlatform(platform.slug)).toBe(platform);
    }
  });
});
