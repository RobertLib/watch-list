import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getMovieDetails: vi.fn(),
  getTVShowDetails: vi.fn(),
}));
const people = vi.hoisted(() => ({ loadPopularPeople: vi.fn() }));
const homeRows = vi.hoisted(() => ({ loadHomeRow: vi.fn() }));
const seasons = vi.hoisted(() => ({ getCachedSeasonRuntimes: vi.fn() }));

vi.mock("./tmdb", () => ({ tmdbApi: api }));
vi.mock("./tmdb-cache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./tmdb-cache")>()),
  getCachedSeasonRuntimes: seasons.getCachedSeasonRuntimes,
}));
vi.mock("./home-rows", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./home-rows")>()),
  loadHomeRow: homeRows.loadHomeRow,
}));
vi.mock("./listing-sections", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./listing-sections")>()),
  loadPopularPeople: people.loadPopularPeople,
}));

const {
  HOME_SNAPSHOT_ROW_LENGTH,
  getHomeSnapshot,
  getMovieSnapshot,
  getPeopleSnapshot,
  getTVSnapshot,
} = await import("./build-time-tmdb");

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXT_PUBLIC_TMDB_API_TOKEN", "token");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

/**
 * The build fails on a TMDB failure, deliberately – a deployment that silently
 * lost its snapshots would go live serving skeletons. A title that left TMDB
 * between the prebuild choosing it and its page rendering is not a failure,
 * though: one such title used to fail the deployment of every other.
 */
describe("build-time snapshots", () => {
  it("builds a title TMDB answers 404 for without a snapshot, asking once", async () => {
    api.getMovieDetails.mockRejectedValue(new Error("TMDB API error: 404 Not Found"));
    api.getTVShowDetails.mockRejectedValue(new Error("TMDB API error: 404 Not Found"));

    await expect(getMovieSnapshot(1)).resolves.toBeNull();
    await expect(getTVSnapshot(2)).resolves.toBeNull();
    expect(api.getMovieDetails).toHaveBeenCalledTimes(1);
  });

  it("still fails the build when a listing answers 404", async () => {
    people.loadPopularPeople.mockRejectedValue(new Error("TMDB API error: 404 Not Found"));

    await expect(getPeopleSnapshot()).rejects.toThrow(/Could not load the \/people list/);
    expect(people.loadPopularPeople).toHaveBeenCalledTimes(1);
  });

  it("still fails the build when a title keeps failing for any other reason", async () => {
    vi.useFakeTimers();
    api.getMovieDetails.mockRejectedValue(new Error("TMDB API error: 503 Service Unavailable"));

    const snapshot = getMovieSnapshot(3);
    const outcome = expect(snapshot).rejects.toThrow(/Could not load film 3/);
    await vi.runAllTimersAsync();
    await outcome;
    expect(api.getMovieDetails).toHaveBeenCalledTimes(5);
  });

  it("answers null without asking when the build has no token", async () => {
    vi.stubEnv("NEXT_PUBLIC_TMDB_API_TOKEN", "");

    await expect(getMovieSnapshot(4)).resolves.toBeNull();
    expect(api.getMovieDetails).not.toHaveBeenCalled();
  });
});

/**
 * Eight rows of twenty cards made the prerendered home page over a megabyte,
 * which Bing reports as too long. The browser loads every row whole anyway;
 * the HTML carries the start of each.
 */
describe("the home page snapshot", () => {
  it("keeps the start of each row", async () => {
    homeRows.loadHomeRow.mockImplementation(async (row: string) =>
      Array.from({ length: 20 }, (_, i) => ({ id: i, title: `${row} ${i}` })),
    );

    const rows = await getHomeSnapshot();

    expect(rows).not.toBeNull();
    for (const items of Object.values(rows!)) {
      expect(items).toHaveLength(HOME_SNAPSHOT_ROW_LENGTH);
      expect(items[0]).toMatchObject({ id: 0 });
    }
  });
});

describe("a series snapshot's runtime", () => {
  const season = (season_number: number, episode_count = 2) => ({
    id: season_number,
    season_number,
    episode_count,
    name: "",
    overview: "",
    air_date: null,
    poster_path: null,
    vote_average: 0,
  });

  it("adds up the aired episodes of every season but the specials, twenty seasons a request", async () => {
    api.getTVShowDetails.mockResolvedValue({
      id: 1416,
      name: "Grey's Anatomy",
      seasons: [season(0), ...Array.from({ length: 23 }, (_, i) => season(i + 1)), season(24, 0)],
    });
    seasons.getCachedSeasonRuntimes.mockImplementation(async (_id: number, batch: number[]) =>
      Object.fromEntries(
        batch.map((n) => [
          n,
          [
            { air_date: "2005-03-27", runtime: 40 },
            // Aired but untimed: counted at the average of the rest.
            { air_date: "2005-04-03", runtime: n === 1 ? null : 40 },
            // Not aired yet: not counted.
            { air_date: "2999-01-01", runtime: 40 },
            { air_date: null, runtime: 40 },
          ],
        ]),
      ),
    );

    const snapshot = await getTVSnapshot(1416);

    expect(seasons.getCachedSeasonRuntimes.mock.calls.map(([, batch]) => batch)).toEqual([
      Array.from({ length: 20 }, (_, i) => i + 1),
      [21, 22, 23],
    ]);
    expect(snapshot?.snapshot_runtime).toEqual({ episodes: 46, minutes: 46 * 40 });
  });

  it("has none for a series with fewer than two aired episodes", async () => {
    api.getTVShowDetails.mockResolvedValue({ id: 7, name: "Pilot", seasons: [season(1, 1)] });
    seasons.getCachedSeasonRuntimes.mockResolvedValue({ 1: [{ air_date: "2020-01-01", runtime: 30 }] });

    const snapshot = await getTVSnapshot(7);

    expect(snapshot).not.toBeNull();
    expect(snapshot?.snapshot_runtime).toBeUndefined();
  });
});
