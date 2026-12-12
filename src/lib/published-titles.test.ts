import { describe, expect, it } from "vitest";
import {
  LINKED_FROM_ELSEWHERE,
  countKept,
  emptyPublished,
  keepPublished,
  publishedTitles,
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
