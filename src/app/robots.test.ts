import { describe, expect, it } from "vitest";
import robots from "./robots";

/** Whether robots.txt's prefix rules keep a crawler off `path`. */
function disallowed(path: string): boolean {
  const rules = robots().rules;
  const rule = Array.isArray(rules) ? rules[0] : rules;
  const disallow = rule.disallow ?? [];
  return (Array.isArray(disallow) ? disallow : [disallow]).some((prefix) =>
    path.startsWith(prefix),
  );
}

describe("robots", () => {
  it("keeps crawlers off the query-string shells, in both trees", () => {
    for (const path of [
      "/movie?id=fight-club-550",
      "/tv?id=the-wire-1438",
      "/person?id=brad-pitt-287",
      "/collection?id=dune-collection-726871",
      "/search?q=dune",
      "/cs/movie?id=klub-rvacu-550",
      "/cs/search?q=duna",
    ]) {
      expect(disallowed(path), path).toBe(true);
    }
  });

  it("leaves every page with an address of its own open", () => {
    for (const path of [
      "/",
      "/movie/fight-club-550",
      "/cs/movie/klub-rvacu-550",
      "/movies",
      "/movies?page=2",
      "/movies-like/fight-club-550",
      "/tv-shows",
      "/people",
      "/person/brad-pitt-287",
      "/genres/movie/action-28",
      "/sitemap.xml",
    ]) {
      expect(disallowed(path), path).toBe(false);
    }
  });

  // They keep themselves out with `noindex`, which a crawler kept off the
  // page would never read.
  it("does not disallow the personal pages", () => {
    for (const path of ["/profile", "/watchlist", "/stats", "/ratings"]) {
      expect(disallowed(path), path).toBe(false);
    }
  });

  it("names the sitemap", () => {
    expect(robots().sitemap).toMatch(/\/sitemap\.xml$/);
  });
});
