import { describe, expect, it } from "vitest";
import { parseTitleLink, sharedQuery, slugQuery, wordsBesideLink } from "./title-links";
import { webManifest } from "./web-manifest";

describe("parseTitleLink: links with an id TMDB can look up", () => {
  it("reads IMDb, in any of its forms", () => {
    const matrix = { kind: "external", source: "IMDb", externalSource: "imdb_id", externalId: "tt0133093" };
    expect(parseTitleLink("https://www.imdb.com/title/tt0133093/")).toEqual(matrix);
    expect(parseTitleLink("https://m.imdb.com/title/tt0133093/?ref_=ext_shr_lnk")).toEqual(matrix);
    expect(parseTitleLink("https://www.imdb.com/cs/title/tt0133093/reviews")).toEqual(matrix);
    expect(parseTitleLink("imdb.com/title/tt0133093")).toEqual(matrix);
    expect(parseTitleLink("tt0133093")).toEqual(matrix);
  });

  it("reads TMDB's and this site's own addresses", () => {
    expect(parseTitleLink("https://www.themoviedb.org/movie/603-the-matrix?language=cs")).toEqual({
      kind: "title", source: "TMDB", mediaType: "movie", id: 603,
    });
    expect(parseTitleLink("https://www.themoviedb.org/tv/1396-breaking-bad/season/1")).toEqual({
      kind: "title", source: "TMDB", mediaType: "tv", id: 1396,
    });
    expect(parseTitleLink("https://www.watch-list.me/cs/tv/pernikovy-tata-1396")).toEqual({
      kind: "title", source: "WatchList", mediaType: "tv", id: 1396,
    });
    expect(parseTitleLink("https://www.watch-list.me/movie?id=the-gallerist-1379537")).toEqual({
      kind: "title", source: "WatchList", mediaType: "movie", id: 1379537,
    });
  });

  it("reads Wikipedia articles in any language, and Wikidata items", () => {
    expect(parseTitleLink("https://cs.wikipedia.org/wiki/Pel%C3%AD%C5%A1ky")).toEqual({
      kind: "wikipedia", source: "Wikipedia", lang: "cs", article: "Pelíšky",
    });
    expect(parseTitleLink("https://en.m.wikipedia.org/wiki/The_Matrix")).toEqual({
      kind: "wikipedia", source: "Wikipedia", lang: "en", article: "The Matrix",
    });
    expect(parseTitleLink("https://www.wikidata.org/wiki/Q83495")).toEqual({
      kind: "external", source: "Wikidata", externalSource: "wikidata_id", externalId: "Q83495",
    });
    expect(parseTitleLink("Q83495")).toMatchObject({ kind: "external", externalId: "Q83495" });
  });
});

describe("parseTitleLink: links with the title's name in the address", () => {
  it("reads ČSFD's film and series pages by their first slug", () => {
    expect(parseTitleLink("https://www.csfd.cz/film/5911-pelisky/prehled/")).toEqual({
      kind: "search", source: "ČSFD", query: "pelisky", year: null, mediaType: null,
    });
    expect(parseTitleLink("https://www.csfd.cz/film/71451-ordinace-v-ruzove-zahrade-2/123-serie-1/")).toMatchObject({
      query: "ordinace v ruzove zahrade 2",
    });
    expect(parseTitleLink("https://www.csfd.sk/film/599424-1917/")).toMatchObject({ query: "1917", year: null });
  });

  it("takes the year and the kind where the address has them", () => {
    expect(parseTitleLink("https://letterboxd.com/film/dune-2021/")).toEqual({
      kind: "search", source: "Letterboxd", query: "dune", year: 2021, mediaType: "movie",
    });
    expect(parseTitleLink("https://letterboxd.com/somebody/film/heat/")).toMatchObject({ query: "heat" });
    expect(parseTitleLink("https://trakt.tv/shows/the-bear-2022")).toMatchObject({ query: "the bear", year: 2022, mediaType: "tv" });
    expect(parseTitleLink("https://www.justwatch.com/cz/film/duna-cast-druha")).toMatchObject({ query: "duna cast druha", mediaType: "movie" });
    expect(parseTitleLink("https://www.justwatch.com/cz/serial/stranger-things")).toMatchObject({ mediaType: "tv" });
    expect(parseTitleLink("https://www.rottentomatoes.com/m/the_matrix")).toMatchObject({ query: "the matrix", mediaType: "movie" });
    expect(parseTitleLink("https://tv.apple.com/cz/show/severance/umc.cmc.1srk2goyh2q2zdxcx605w8vtx")).toMatchObject({
      source: "Apple TV", query: "severance", mediaType: "tv",
    });
    expect(parseTitleLink("https://www.primevideo.com/detail/The-Boys/0KRGHGZCHKS920ZQGY5LBRF7MA")).toMatchObject({
      source: "Prime Video", query: "The Boys",
    });
  });

  it("does not take a number in the title for a year or a site's id", () => {
    expect(slugQuery("blade-runner-2049")).toEqual({ query: "blade runner 2049", year: null });
    expect(slugQuery("2001-a-space-odyssey")).toEqual({ query: "2001 a space odyssey", year: null });
    expect(parseTitleLink("https://letterboxd.com/film/1917/")).toMatchObject({ query: "1917", year: null });
  });
});

describe("parseTitleLink: everything else", () => {
  it("knows the links only their own service can read", () => {
    expect(parseTitleLink("https://www.netflix.com/cz/title/80057281")).toEqual({ kind: "unreadable", source: "Netflix" });
    expect(parseTitleLink("https://play.max.com/show/abc")).toEqual({ kind: "unreadable", source: "HBO Max" });
    expect(parseTitleLink("https://boxd.it/2bfi")).toEqual({ kind: "unreadable", source: "Letterboxd" });
    expect(parseTitleLink("https://www.primevideo.com/detail/0KRGHGZCHKS920ZQGY5LBRF7MA")).toEqual({
      kind: "unreadable", source: "Prime Video",
    });
  });

  it("does not search for the id in a Prime Video or Amazon share", () => {
    const unreadable = { kind: "unreadable", source: "Prime Video" };
    expect(
      parseTitleLink("https://www.primevideo.com/detail/0KRGHGZCHKS920ZQGY5LBRF7MA/ref=atv_dp_share_cu_r"),
    ).toEqual(unreadable);
    expect(parseTitleLink("https://www.amazon.com/gp/video/detail/B0B8SQT4V3/ref=atv_dp_share_cu_r")).toEqual(unreadable);
    expect(parseTitleLink("https://www.amazon.de/gp/video/detail/B0B8SQT4V3/ABCDEF")).toEqual(unreadable);
    expect(parseTitleLink("https://app.primevideo.com/detail?gti=amzn1.dv.gti.123&ref_=atv_dp_share_mv")).toEqual(
      unreadable,
    );
    // A name still reads, with or without the tracking segment after the id.
    expect(
      parseTitleLink("https://www.primevideo.com/detail/The-Boys/0KRGHGZCHKS920ZQGY5LBRF7MA/ref=atv_sr_def_c"),
    ).toMatchObject({ kind: "search", query: "The Boys" });
  });

  it("names a host it does not know", () => {
    expect(parseTitleLink("https://example.com/films/dune")).toEqual({ kind: "unknown", host: "example.com" });
  });

  it("finds the link in a shared sentence, without its full stop", () => {
    expect(parseTitleLink("Podívej se na tohle: https://www.csfd.cz/film/5911-pelisky/.")).toMatchObject({
      source: "ČSFD", query: "pelisky",
    });
    expect(parseTitleLink("Check out The Matrix (1999) on IMDb (https://www.imdb.com/title/tt0133093/)")).toMatchObject({
      externalId: "tt0133093",
    });
    expect(parseTitleLink("Watch it (https://www.imdb.com/title/tt0133093/).")).toMatchObject({
      externalId: "tt0133093",
    });
  });

  it("keeps a bracket the address opened: Wikipedia's disambiguated articles", () => {
    const dune = { kind: "wikipedia", source: "Wikipedia", lang: "en", article: "Dune (2021 film)" };
    expect(parseTitleLink("https://en.wikipedia.org/wiki/Dune_(2021_film)")).toEqual(dune);
    expect(parseTitleLink("(see https://en.wikipedia.org/wiki/Dune_(2021_film))")).toEqual(dune);
    expect(parseTitleLink("Dune (https://en.wikipedia.org/wiki/Dune_(2021_film)).")).toEqual(dune);
    expect(parseTitleLink("en.wikipedia.org/wiki/Dune_(2021_film)")).toEqual(dune);
    expect(parseTitleLink("[https://en.wikipedia.org/wiki/Heat_(1995_film)]")).toMatchObject({
      article: "Heat (1995 film)",
    });
  });

  it("trims a long run of brackets in one pass", () => {
    const started = performance.now();
    parseTitleLink(`https://www.imdb.com/title/tt0133093/${")".repeat(100_000)}x`);
    parseTitleLink(`https://www.imdb.com/title/tt0133093/${".".repeat(100_000)}`);
    expect(performance.now() - started).toBeLessThan(500);
  });

  it("leaves plain words to the search", () => {
    expect(parseTitleLink("pelíšky")).toBeNull();
    expect(parseTitleLink("the matrix 1999")).toBeNull();
    expect(parseTitleLink("Mr. Robot")).toBeNull();
  });
});

describe("sharedQuery", () => {
  it("reads the search box, then what a share brought: link, text, title", () => {
    const params = (entries: Record<string, string>) => new URLSearchParams(entries);
    expect(sharedQuery(params({ q: "heat", url: "https://imdb.com/title/tt0113277" }))).toBe("heat");
    expect(sharedQuery(params({ title: "Heat", text: "Watch this", url: "https://imdb.com/title/tt0113277" }))).toBe(
      "https://imdb.com/title/tt0113277",
    );
    expect(sharedQuery(params({ title: "Heat", text: "Heat https://imdb.com/title/tt0113277" }))).toBe(
      "Heat https://imdb.com/title/tt0113277",
    );
    expect(sharedQuery(params({ title: "Heat" }))).toBe("Heat");
    expect(sharedQuery(params({}))).toBe("");
  });
});

describe("wordsBesideLink", () => {
  const params = (entries: Record<string, string>) => new URLSearchParams(entries);

  it("takes the name a share quotes, else its title or text without the link", () => {
    expect(
      wordsBesideLink(params({ text: "Watch \"Wednesday\" on Netflix https://www.netflix.com/title/81231974" })),
    ).toBe("Wednesday");
    expect(wordsBesideLink(params({ text: "Podívej se na „Pelíšky“: https://www.netflix.com/title/1" }))).toBe("Pelíšky");
    expect(
      wordsBesideLink(params({ title: "Wednesday | Netflix Official Site", url: "https://www.netflix.com/title/81231974" })),
    ).toBe("Wednesday");
    expect(wordsBesideLink(params({ title: "Heat", text: "https://youtu.be/abc" }))).toBe("Heat");
    expect(wordsBesideLink(params({ q: "Heat netflix.com/title/123" }))).toBe("Heat");
    expect(wordsBesideLink(params({ q: "Mr. Robot – https://www.netflix.com/title/80108206." }))).toBe("Mr. Robot");
  });

  it("is empty when nothing came but the link", () => {
    expect(wordsBesideLink(params({ q: "https://www.netflix.com/title/80057281" }))).toBe("");
    expect(wordsBesideLink(params({ url: "https://www.netflix.com/title/80057281", text: " " }))).toBe("");
    expect(wordsBesideLink(params({ q: "netflix.com/title/80057281" }))).toBe("");
  });
});

describe("the share target", () => {
  it("opens each tree's own search page with what was shared", () => {
    expect(webManifest("en").share_target).toEqual({
      action: "/search",
      method: "GET",
      params: { title: "title", text: "text", url: "url" },
    });
    expect(webManifest("cs").share_target?.action).toBe("/cs/search");
  });
});
