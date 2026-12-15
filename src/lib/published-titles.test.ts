import { afterEach, describe, expect, it, vi } from "vitest";
import {
  FIRST_DEPLOY_ENV,
  LINKED_FROM_ELSEWHERE,
  countKept,
  countPublished,
  emptyPublished,
  keepPublished,
  mayStartAfresh,
  publishedFromSitemap,
  publishedTitles,
  startAfresh,
  withNames,
} from "../../scripts/published-titles.mjs";
import { isSlugOf } from "./prerendered-titles-server";

const ORIGIN = "https://www.watch-list.me";

const sitemap = (...paths: string[]) =>
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${paths
  .map(
    (path) => `<url>
<loc>${ORIGIN}${path}</loc>
<xhtml:link rel="alternate" hreflang="en" href="${ORIGIN}/movie/ignored-1" />
<changefreq>weekly</changefreq>
</url>`,
  )
  .join("\n")}
</urlset>`;

describe("publishedTitles", () => {
  it("reads each tree's titles, series and people in sitemap order", () => {
    const published = publishedTitles(
      sitemap(
        "/",
        "/movies",
        "/movie/the-dark-knight-155",
        "/cs/movie/temny-rytir-155",
        "/movie/fight-club-550",
        "/tv/the-wire-1438",
        "/person/brad-pitt-287",
        "/genres/movie/action-28",
        "/movies-like/the-dark-knight-155",
      ),
      ORIGIN,
    );

    expect(published.movie).toEqual([
      { id: 155, slug: "the-dark-knight-155" },
      { id: 550, slug: "fight-club-550" },
    ]);
    expect(published.tv).toEqual([{ id: 1438, slug: "the-wire-1438" }]);
    expect(published.person).toEqual([{ id: 287, slug: "brad-pitt-287" }]);
    expect(published.cs.movie).toEqual([{ id: 155, slug: "temny-rytir-155" }]);
    expect(published.cs.tv).toEqual([]);
  });

  // The alternates name other pages of the same title; only `<loc>` is a page
  // the sitemap submits.
  it("reads only <loc>, not the hreflang alternates", () => {
    expect(publishedTitles(sitemap("/about"), ORIGIN).movie).toEqual([]);
  });

  it("keeps a bare-id slug, the form a name with no Latin letters gets", () => {
    expect(publishedTitles(sitemap("/movie/129"), ORIGIN).movie).toEqual([
      { id: 129, slug: "129" },
    ]);
  });

  it("skips other origins, query pages and slugs without an id", () => {
    const published = publishedTitles(
      `${sitemap("/movie/no-id-here", "/movie?id=fight-club-550", "/tv/-250599")}
       <loc>https://elsewhere.example/movie/fight-club-550</loc>`,
      ORIGIN,
    );
    expect(published).toEqual(emptyPublished());
  });

  it("lists a title once per tree", () => {
    expect(
      publishedTitles(sitemap("/movie/a-1", "/movie/a-1"), ORIGIN).movie,
    ).toEqual([{ id: 1, slug: "a-1" }]);
  });
});

describe("keepPublished", () => {
  const published = [
    { id: 3, slug: "old-name-3" },
    { id: 1, slug: "one-1" },
  ];

  it("keeps every published page first, in order, under its published slug", () => {
    const kept = keepPublished(
      published,
      [
        { id: 1, name: "One" },
        { id: 3, name: "Renamed" },
        { id: 7, name: "Seven" },
      ],
      10,
    );
    expect(kept).toEqual([
      { id: 3, slug: "old-name-3" },
      { id: 1, slug: "one-1" },
      { id: 7, name: "Seven" },
    ]);
    expect(countKept(kept)).toBe(2);
  });

  // The bug this exists for: "popular right now" used to push yesterday's
  // pages out of the list, and each one became a 404.
  it("never drops a published page to make room, even past the limit", () => {
    expect(keepPublished(published, [{ id: 9, name: "Nine" }], 1)).toEqual(
      published,
    );
  });

  it("adds new titles only while there is room", () => {
    expect(
      keepPublished(
        published,
        [
          { id: 8, name: "Eight" },
          { id: 9, name: "Nine" },
        ],
        3,
      ).map(({ id }) => id),
    ).toEqual([3, 1, 8]);
  });

  it("takes a fresh entry that is already a slug as it is", () => {
    expect(keepPublished([], [{ id: 287, slug: "brad-pitt-287" }], 5)).toEqual([
      { id: 287, slug: "brad-pitt-287" },
    ]);
  });

  it("is today's choice alone when nothing is published yet", () => {
    expect(
      keepPublished([], [{ id: 1, name: "One" }, { id: 2, name: "Two" }], 1),
    ).toEqual([{ id: 1, name: "One" }]);
  });

  // TMDB removed the person (a merged duplicate, say): the page would be an
  // empty `noindex` one, listed in the sitemap for ever.
  it("drops what TMDB no longer has, and gives its place to the next in line", () => {
    expect(
      keepPublished(
        published,
        [{ id: 3, name: "Three again" }, { id: 7, name: "Seven" }, { id: 8, name: "Eight" }],
        2,
        new Set([3]),
      ),
    ).toEqual([
      { id: 1, slug: "one-1" },
      { id: 7, name: "Seven" },
    ]);
  });
});

describe("countPublished", () => {
  it("counts every page of both trees", () => {
    const published = publishedTitles(
      sitemap("/movie/fight-club-550", "/tv/the-wire-1438", "/cs/movie/klub-rvacu-550", "/moods"),
      ORIGIN,
    );
    expect(countPublished(published)).toBe(3);
    expect(countPublished(emptyPublished())).toBe(0);
    // An HTML page answering 200 in place of the sitemap lists nothing.
    expect(countPublished(publishedTitles("<!doctype html><title>Site not found</title>", ORIGIN))).toBe(0);
  });
});

/**
 * A sitemap answering 404, or listing no title pages, is what a site never
 * deployed looks like – and what a site that is down looks like too. Only a
 * person can tell the two apart, so a deploy build refuses to start over
 * unless told this is the first deploy.
 */
describe("mayStartAfresh", () => {
  it("lets a local build go on as if nothing were published", () => {
    expect(mayStartAfresh({})).toBe(true);
    expect(mayStartAfresh({ CI: "" })).toBe(true);
  });

  it("stops a deploy build, unless told it is the first deploy", () => {
    expect(mayStartAfresh({ CI: "true" })).toBe(false);
    expect(mayStartAfresh({ CI: "true", [FIRST_DEPLOY_ENV]: "" })).toBe(false);
    expect(mayStartAfresh({ CI: "true", [FIRST_DEPLOY_ENV]: "0" })).toBe(false);
    expect(mayStartAfresh({ CI: "true", [FIRST_DEPLOY_ENV]: "1" })).toBe(true);
    expect(mayStartAfresh({ CI: "true", [FIRST_DEPLOY_ENV]: "true" })).toBe(true);
  });

  it("is named plainly", () => {
    expect(FIRST_DEPLOY_ENV).toBe("FIRST_DEPLOY");
  });
});

describe("publishedFromSitemap", () => {
  const URL_ = `${ORIGIN}/sitemap.xml`;
  const CI = { CI: "true" };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reads what a sitemap that lists title pages publishes", () => {
    const published = publishedFromSitemap(
      { body: sitemap("/movie/fight-club-550") },
      URL_,
      ORIGIN,
      CI,
    );
    expect(published.movie).toEqual([{ id: 550, slug: "fight-club-550" }]);
  });

  // GitHub Pages answers 404 for the whole domain when its custom domain comes
  // loose: a scheduled build then would have dropped pages for good.
  it("stops a deploy build at a 404, a sitemap without titles or no answer", () => {
    for (const answer of [
      { status: 404 as const },
      { body: sitemap("/moods", "/genres") },
      { body: "<!doctype html><title>Site not found</title>" },
      { problem: "answered 503" },
    ]) {
      expect(() => publishedFromSitemap(answer, URL_, ORIGIN, CI)).toThrow(
        /Not building\. .*FIRST_DEPLOY=1/,
      );
    }
  });

  it("starts afresh when told this is the first deploy, or on a local build", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(
      publishedFromSitemap({ status: 404 }, URL_, ORIGIN, { ...CI, [FIRST_DEPLOY_ENV]: "1" }),
    ).toEqual(emptyPublished());
    expect(publishedFromSitemap({ body: sitemap("/moods") }, URL_, ORIGIN, {})).toEqual(
      emptyPublished(),
    );
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls[0][0]).toContain("answered 404");
  });
});

describe("startAfresh", () => {
  it("says what it would have cost, and how to go on when there is nothing to keep", () => {
    expect(() =>
      startAfresh(
        "https://www.watch-list.me/data/catalog-us.json answered 404",
        "tracking US's catalogues from today",
        "every arrival so far would be forgotten",
        { CI: "true" },
      ),
    ).toThrow(
      "prebuild: https://www.watch-list.me/data/catalog-us.json answered 404. A deploy build " +
        "that went on would be tracking US's catalogues from today, and every arrival so far " +
        "would be forgotten. Not building. If this really is the first deploy to this " +
        "address, run it with FIRST_DEPLOY=1.",
    );
  });
});

describe("isSlugOf", () => {
  it("accepts the slugs createSlug makes for the id", () => {
    expect(isSlugOf("fight-club-550", 550)).toBe(true);
    expect(isSlugOf("blade-runner-2049-335984", 335984)).toBe(true);
    expect(isSlugOf("550", 550)).toBe(true);
  });

  it("refuses another id, odd characters and path tricks", () => {
    expect(isSlugOf("fight-club-550", 551)).toBe(false);
    expect(isSlugOf("Fight-Club-550", 550)).toBe(false);
    expect(isSlugOf("../550", 550)).toBe(false);
    expect(isSlugOf("-550", 550)).toBe(false);
    expect(isSlugOf("fight--club-550", 550)).toBe(false);
  });
});

describe("LINKED_FROM_ELSEWHERE", () => {
  it("names each page by a slug a build can write", () => {
    for (const entries of Object.values(LINKED_FROM_ELSEWHERE)) {
      for (const { id, slug } of entries) expect(isSlugOf(slug, id)).toBe(true);
    }
  });

  // The point of the list: a full list stops taking new titles, but never
  // these.
  it("is kept even when the list is already full", () => {
    const full = [{ id: 1, slug: "one-1" }];
    const kept = keepPublished(
      [...full, ...LINKED_FROM_ELSEWHERE.person],
      [{ id: 2, name: "Two" }],
      1,
    );
    expect(kept.map(({ id }) => id)).toEqual([
      1,
      ...LINKED_FROM_ELSEWHERE.person.map(({ id }) => id),
    ]);
  });
});

describe("withNames", () => {
  it("gives a published entry the name it lacks, and keeps the rest as they are", () => {
    const names = new Map([
      [1, "One"],
      [2, "Renamed"],
    ]);
    expect(
      withNames(
        [
          { id: 1, slug: "one-1" },
          { id: 2, name: "Two" },
          { id: 3, slug: "three-3" },
        ],
        names,
      ),
    ).toEqual([
      { id: 1, slug: "one-1", name: "One" },
      { id: 2, name: "Two" },
      { id: 3, slug: "three-3" },
    ]);
  });

  // The Czech list takes its people from the English one, named by then.
  it("survives keepPublished", () => {
    expect(
      keepPublished([], [{ id: 287, slug: "brad-pitt-287", name: "Brad Pitt" }], 5),
    ).toEqual([{ id: 287, slug: "brad-pitt-287", name: "Brad Pitt" }]);
  });
});
