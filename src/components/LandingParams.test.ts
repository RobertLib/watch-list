import { describe, expect, it } from "vitest";
import { genrePlatformParams } from "./GenreLandingPage";
import { moodPlatformParams } from "./MoodLandingPage";

/**
 * The pages each tree's static export writes for its platform landings. A
 * platform the tree's region does not have would be a page per genre and per
 * mood with nothing on it, so each tree writes only its own.
 */
describe("platform landing params", () => {
  const platformsOf = (params: { platform: string }[]) =>
    [...new Set(params.map((p) => p.platform))].sort();

  it("writes the Czech tree's genre landings for the Czech services", () => {
    const czech = platformsOf(genrePlatformParams("movie", "cs"));
    expect(czech).toContain("oneplay");
    expect(czech).toContain("prima-plus");
    expect(czech).not.toContain("hulu");
    expect(czech).not.toContain("paramount-plus");

    const english = platformsOf(genrePlatformParams("tv"));
    expect(english).toContain("hulu");
    expect(english).not.toContain("oneplay");
  });

  it("writes the same number of pages in both trees", () => {
    expect(genrePlatformParams("movie", "cs")).toHaveLength(genrePlatformParams("movie").length);
    expect(moodPlatformParams("cs")).toHaveLength(moodPlatformParams().length);
  });

  it("gives the Czech mood its platform pages", () => {
    const czech = moodPlatformParams("cs").filter((p) => p.slug === "czech");
    expect(czech.map((p) => p.platform)).toContain("oneplay");
  });
});
