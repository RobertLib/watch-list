import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  findByExternalId: vi.fn(),
  getMovieDetails: vi.fn(),
  getTVShowDetails: vi.fn(),
}));
vi.mock("./tmdb", () => ({ tmdbApi: api }));

const { resolveTitleLink } = await import("./title-link-data");

const matrix = {
  id: 603,
  title: "Matrix",
  overview: "",
  poster_path: "/m.jpg",
  backdrop_path: null,
  release_date: "1999-03-31",
  vote_average: 8.2,
  vote_count: 26000,
  genre_ids: [28],
};

beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("resolveTitleLink", () => {
  it("looks an IMDb id up in TMDB and gives its film as a card", async () => {
    api.findByExternalId.mockResolvedValue({ movie_results: [matrix], tv_results: [] });
    const titles = await resolveTitleLink({
      kind: "external", source: "IMDb", externalSource: "imdb_id", externalId: "tt0133093",
    });
    expect(api.findByExternalId).toHaveBeenCalledWith("imdb_id", "tt0133093");
    expect(titles).toMatchObject([{ id: 603, title: "Matrix", media_type: "movie" }]);
  });

  it("takes an episode's IMDb page to its series", async () => {
    api.findByExternalId.mockResolvedValue({ movie_results: [], tv_results: [], tv_episode_results: [{ show_id: 1396 }] });
    api.getTVShowDetails.mockResolvedValue({
      id: 1396, name: "Perníkový táta", overview: "", poster_path: null, backdrop_path: null,
      first_air_date: "2008-01-20", vote_average: 8.9, vote_count: 15000, genres: [{ id: 18, name: "Drama" }],
    });
    const titles = await resolveTitleLink({
      kind: "external", source: "IMDb", externalSource: "imdb_id", externalId: "tt0959621",
    });
    expect(titles).toEqual([expect.objectContaining({ id: 1396, title: "Perníkový táta", media_type: "tv", genre_ids: [18] })]);
  });

  it("reads TMDB's own id as the title's details", async () => {
    api.getMovieDetails.mockResolvedValue({ ...matrix, genres: [{ id: 28, name: "Akční" }] });
    const titles = await resolveTitleLink({ kind: "title", source: "TMDB", mediaType: "movie", id: 603 });
    expect(titles).toEqual([expect.objectContaining({ id: 603, media_type: "movie", genre_ids: [28] })]);
  });

  it("answers 'none' for an id TMDB does not have, and fails on anything else", async () => {
    api.getMovieDetails.mockRejectedValueOnce(new Error("TMDB API error: 404 Not Found"));
    await expect(resolveTitleLink({ kind: "title", source: "TMDB", mediaType: "movie", id: 9 })).resolves.toEqual([]);
    api.getMovieDetails.mockRejectedValueOnce(new Error("TMDB API error: 503 Service Unavailable"));
    await expect(resolveTitleLink({ kind: "title", source: "TMDB", mediaType: "movie", id: 9 })).rejects.toThrow(/503/);
  });

  it("goes from a Wikipedia article to its Wikidata item, then to TMDB", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ query: { pages: { "123": { pageprops: { wikibase_item: "Q1194979" } } } } })),
    );
    vi.stubGlobal("fetch", fetchMock);
    api.findByExternalId.mockResolvedValue({ movie_results: [{ ...matrix, id: 9440, title: "Pelíšky" }], tv_results: [] });

    const titles = await resolveTitleLink({ kind: "wikipedia", source: "Wikipedia", lang: "cs", article: "Pelíšky" });

    const asked = new URL(String((fetchMock.mock.calls[0] as unknown[])[0]));
    expect(asked.hostname).toBe("cs.wikipedia.org");
    expect(asked.searchParams.get("titles")).toBe("Pelíšky");
    expect(asked.searchParams.get("origin")).toBe("*");
    expect(api.findByExternalId).toHaveBeenCalledWith("wikidata_id", "Q1194979");
    expect(titles.map((title) => title.title)).toEqual(["Pelíšky"]);
  });

  it("finds nothing for an article with no Wikidata item", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ query: { pages: { "-1": { missing: "" } } } }))));
    await expect(resolveTitleLink({ kind: "wikipedia", source: "Wikipedia", lang: "en", article: "Nope" })).resolves.toEqual([]);
    expect(api.findByExternalId).not.toHaveBeenCalled();
  });
});
