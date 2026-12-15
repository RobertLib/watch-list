import { describe, expect, it } from "vitest";
import {
  CATALOG_SERVICES,
  FORGET_AFTER_DAYS,
  MAX_HELD_DAYS,
  NEWS_DAYS,
  NEWS_LIMIT as SCRIPT_NEWS_LIMIT,
  RETURN_AFTER_DAYS,
  advanceService,
  arrivalsOf,
  arrivalsPath,
  dayNumber,
  dayString,
  isRegionState,
  readCatalogue,
  recentArrivalIds,
} from "../../scripts/catalog-news.mjs";
import {
  landingPlatforms,
  streamingPlatformProviderFilter,
} from "./streaming-landing";
import {
  NEWS_DAYS as PAGE_NEWS_DAYS,
  NEWS_LIMIT,
  arrivalsByDay,
  formatDay,
  formatMonth,
  formatNewsWindow,
  isCappedNews,
  isIndexableNews,
  newsWindow,
  type PlatformArrival,
  type PlatformNews,
} from "./platform-news";

type Entry = [number, number, number];
interface ServiceState {
  since: number;
  movie: Entry[];
  tv: Entry[];
  held?: number;
  heldOn?: number;
}

const TODAY = dayNumber(new Date("2026-12-15T12:00:00Z"));

function ids(movie: number[], tv: number[] = []) {
  return { movie: new Set(movie), tv: new Set(tv) };
}

function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

function entry(state: ServiceState, kind: "movie" | "tv", id: number): Entry | undefined {
  return state[kind].find(([entryId]) => entryId === id);
}

/** A catalogue of 200 films seen since `since`, all there at `last`. */
function catalogue(last: number, since = last - 40): ServiceState {
  return { since, movie: range(1, 200).map((id) => [id, 0, last] as Entry), tv: [] };
}

describe("CATALOG_SERVICES", () => {
  it("is each tree's landing platforms, with the same provider ids", () => {
    for (const locale of ["en", "cs"] as const) {
      expect(CATALOG_SERVICES[locale]).toEqual(
        landingPlatforms(locale).map((platform) => ({
          slug: platform.slug,
          providers: streamingPlatformProviderFilter(platform),
        })),
      );
    }
  });
});

describe("days", () => {
  it("counts whole UTC days, and prints them back", () => {
    expect(dayString(TODAY)).toBe("2026-12-15");
    expect(dayNumber(new Date("2026-12-15T00:00:00Z"))).toBe(TODAY);
    expect(dayNumber(new Date("2026-12-15T23:59:59Z"))).toBe(TODAY);
  });
});

describe("advanceService", () => {
  it("starts a service as it is today, with nothing counted as new", () => {
    const { state, note } = advanceService(undefined, ids([1, 2], [3]), TODAY);
    expect(state).toEqual({ since: TODAY, movie: [[1, 0, TODAY], [2, 0, TODAY]], tv: [[3, 0, TODAY]] });
    expect(note).toMatch(/starts/);
  });

  it("dates a title that was not there yesterday to today, and keeps the rest", () => {
    const { state, note } = advanceService(catalogue(TODAY - 1), ids([...range(1, 200), 500]), TODAY);
    expect(note).toBeUndefined();
    expect(entry(state, "movie", 500)).toEqual([500, TODAY, TODAY]);
    expect(entry(state, "movie", 1)).toEqual([1, 0, TODAY]);
    expect(state.since).toBe(TODAY - 41);
  });

  it("keeps the first day of a title gone for a few days and back", () => {
    const yesterday = catalogue(TODAY - 1);
    yesterday.movie.push([500, TODAY - 10, TODAY - 4]);
    const { state } = advanceService(yesterday, ids([...range(1, 200), 500]), TODAY);
    expect(entry(state, "movie", 500)).toEqual([500, TODAY - 10, TODAY]);
  });

  it("counts a title back after a long absence as new again", () => {
    const yesterday = catalogue(TODAY - 1);
    yesterday.movie.push([500, 0, TODAY - RETURN_AFTER_DAYS - 2]);
    const { state } = advanceService(yesterday, ids([...range(1, 200), 500]), TODAY);
    expect(entry(state, "movie", 500)).toEqual([500, TODAY, TODAY]);
  });

  it("remembers a title that left, until it has been gone too long", () => {
    const yesterday = catalogue(TODAY - 1);
    yesterday.movie.push([600, TODAY - 90, TODAY - FORGET_AFTER_DAYS - 1]);
    const { state } = advanceService(yesterday, ids(range(2, 200)), TODAY);
    expect(entry(state, "movie", 1)).toEqual([1, 0, TODAY - 1]);
    expect(entry(state, "movie", 600)).toBeUndefined();
  });

  it("does not believe a catalogue that shrank overnight, and says so loudly", () => {
    const yesterday = catalogue(TODAY - 1);
    const { state, note, warning } = advanceService(yesterday, ids([...range(1, 100), 500]), TODAY);
    expect(state).toEqual({ ...yesterday, held: 1, heldOn: TODAY });
    expect(note).toMatch(/keeping the previous state \(day 1 of 3/);
    expect(warning).toBe(true);
  });

  it("holds a smaller catalogue off for three days, however many builds read them", () => {
    const smaller = ids(range(1, 100));
    let state: ServiceState = catalogue(TODAY - 1);
    for (const day of [TODAY, TODAY, TODAY + 1, TODAY + 2, TODAY + 2]) {
      const advanced = advanceService(state, smaller, day);
      expect(advanced.warning).toBe(true);
      state = advanced.state;
    }
    expect(state).toMatchObject({ held: MAX_HELD_DAYS, heldOn: TODAY + 2 });
    // Every film is still there as of the day before the first held one.
    expect(state.movie).toHaveLength(200);
    expect(entry(state, "movie", 150)).toEqual([150, 0, TODAY - 1]);
  });

  it("takes a catalogue still smaller after the days held, with nothing in it counted as new", () => {
    const held = { ...catalogue(TODAY - 1), held: MAX_HELD_DAYS, heldOn: TODAY + 2 };
    held.movie.push([300, TODAY - 5, TODAY - 1]);
    const { state, note, warning } = advanceService(held, ids([...range(1, 100), 300, 900]), TODAY + 3);
    expect(warning).toBe(true);
    expect(note).toMatch(/for 4 days; taking that as the catalogue now/);
    expect(state).not.toHaveProperty("held");
    expect(state).not.toHaveProperty("heldOn");
    // New to the state, but not news: the service has not been watched closely enough to say when it came.
    expect(entry(state, "movie", 900)).toEqual([900, 0, TODAY + 3]);
    // A recent arrival still there keeps its day.
    expect(entry(state, "movie", 300)).toEqual([300, TODAY - 5, TODAY + 3]);
    // What is gone is remembered as gone, so a return within a month is not news either.
    expect(entry(state, "movie", 150)).toEqual([150, 0, TODAY - 1]);
    // And the next day compares with the smaller catalogue: the same answer is an ordinary day.
    const next = advanceService(state, ids([...range(1, 100), 300, 900]), TODAY + 4);
    expect(next.note).toBeUndefined();
    expect(next.warning).toBeUndefined();
  });

  it("ends a run of held days at the first day believed", () => {
    const held = { ...catalogue(TODAY - 1), held: 2, heldOn: TODAY };
    const { state, warning } = advanceService(held, ids(range(1, 200)), TODAY + 1);
    expect(warning).toBeUndefined();
    expect(state).not.toHaveProperty("held");
    const smaller = advanceService(state, ids(range(1, 100)), TODAY + 2);
    expect(smaller.state).toMatchObject({ held: 1, heldOn: TODAY + 2 });
  });

  it("reads a day that added a large part of a catalogue as a remapping, not news", () => {
    const { state, note } = advanceService(catalogue(TODAY - 1), ids([...range(1, 200), ...range(1001, 1150)]), TODAY);
    expect(note).toMatch(/remapping/);
    expect(entry(state, "movie", 1001)).toEqual([1001, 0, TODAY]);
  });

  it("agrees with itself when run twice on one day", () => {
    const once = advanceService(catalogue(TODAY - 1), ids([...range(1, 200), 500]), TODAY).state;
    const twice = advanceService(once, ids([...range(1, 200), 500]), TODAY).state;
    expect(twice).toEqual(once);
  });
});

describe("arrivalsOf", () => {
  const listed = new Map<string, Record<string, unknown>>(
    [
      ["movie:1", { id: 1, title: "Old", vote_count: 900 }],
      ["movie:2", { id: 2, title: "Today, little known", vote_count: 5, release_date: "2026-11-01" }],
      ["movie:3", { id: 3, title: "Today, well known", vote_count: 500, poster_path: "/p.jpg" }],
      ["tv:4", { id: 4, name: "A series", vote_count: 50, first_air_date: "2026-12-01" }],
      ["movie:5", { id: 5, title: "Too long ago", vote_count: 50 }],
    ],
  );
  const state: ServiceState = {
    since: TODAY - 60,
    movie: [
      [1, 0, TODAY],
      [2, TODAY, TODAY],
      [3, TODAY, TODAY],
      [5, TODAY - NEWS_DAYS, TODAY],
      [6, TODAY - 2, TODAY - 1],
    ],
    tv: [[4, TODAY - 3, TODAY]],
  };

  it("lists what arrived in the last thirty days and is still there, newest and best known first", () => {
    const arrivals = arrivalsOf(state, listed, TODAY);
    expect(arrivals.map(({ id, day }) => [id, day])).toEqual([
      [3, "2026-12-15"],
      [2, "2026-12-15"],
      [4, "2026-12-12"],
    ]);
  });

  it("gives each one as a card", () => {
    const [, little, series] = arrivalsOf(state, listed, TODAY);
    expect(little).toMatchObject({ title: "Today, little known", media_type: "movie", release_date: "2026-11-01", poster_path: null });
    expect(series).toMatchObject({ id: 4, title: "A series", media_type: "tv", release_date: "2026-12-01" });
  });

  it("goes by the state's last reading, so a day not believed still lists the day before's", () => {
    const kept: ServiceState = { since: TODAY - 60, movie: [[2, TODAY - 1, TODAY - 1]], tv: [] };
    expect(arrivalsOf(kept, listed, TODAY).map(({ id }) => id)).toEqual([2]);
  });
});

describe("recentArrivalIds", () => {
  it("gives every recent arrival still there as [id, day], uncapped and unlisted", () => {
    const state: ServiceState = {
      since: TODAY - 60,
      movie: [
        [1, 0, TODAY],
        [2, TODAY, TODAY],
        [5, TODAY - NEWS_DAYS, TODAY],
        [6, TODAY - 2, TODAY - 1],
        ...Array.from({ length: 150 }, (_, i): [number, number, number] => [1000 + i, TODAY - 1, TODAY]),
      ],
      tv: [[4, TODAY - 3, TODAY]],
    };
    const recent = recentArrivalIds(state, TODAY);
    expect(recent.movie).toHaveLength(151);
    expect(recent.movie[0]).toEqual([2, TODAY]);
    expect(recent.tv).toEqual([[4, TODAY - 3]]);
  });

  it("is published beside the state, a file per region", () => {
    expect(arrivalsPath("CZ")).toBe("/data/arrivals-cz.json");
  });
});

describe("readCatalogue", () => {
  function fakeTmdb(total: (params: Record<string, string>) => number) {
    const calls: Record<string, string>[] = [];
    const tmdb = async (_path: string, params: Record<string, string>) => {
      calls.push(params);
      const results = total(params);
      const page = Number(params.page);
      const start = (page - 1) * 20;
      const count = Math.max(0, Math.min(20, results - start));
      const offset = Number(params["primary_release_date.gte"]?.slice(0, 4) ?? 0) * 100_000;
      return {
        total_results: results,
        total_pages: Math.ceil(results / 20),
        results: Array.from({ length: count }, (_, i) => ({ id: offset + start + i + 1, title: "x" })),
      };
    };
    const mapLimit = <T, R>(items: T[], _limit: number, fn: (item: T) => Promise<R>) =>
      Promise.all(items.map(fn));
    return { tmdb, mapLimit, calls };
  }

  it("reads every page of a catalogue", async () => {
    const { tmdb, mapLimit } = fakeTmdb((params) => (params.sort_by === "original_title.asc" ? 45 : 0));
    const listed = await readCatalogue({ tmdb, mapLimit, inFlight: 4 }, { slug: "netflix", providers: "8" }, "CZ", "cs-CZ");
    expect(listed.size).toBe(45);
  });

  it("reads one too big to page through in spans of years", async () => {
    const { tmdb, mapLimit, calls } = fakeTmdb((params) => {
      if (params.sort_by !== "original_title.asc") return 0;
      const from = params["primary_release_date.gte"];
      return from ? 30 : 25_000;
    });
    const listed = await readCatalogue({ tmdb, mapLimit, inFlight: 4 }, { slug: "prime-video", providers: "9|119" }, "US", "en-US");
    const spans = calls.filter((params) => params.page === "1" && params["primary_release_date.gte"]);
    expect(spans.length).toBe(2);
    expect(listed.size).toBe(60);
  });
});

describe("isRegionState", () => {
  it("accepts only a state of this script's shape, for the region asked about", () => {
    expect(isRegionState({ v: 1, region: "CZ", services: {} }, "CZ")).toBe(true);
    expect(isRegionState({ v: 1, region: "US", services: {} }, "CZ")).toBe(false);
    expect(isRegionState({ v: 2, region: "CZ", services: {} }, "CZ")).toBe(false);
    expect(isRegionState(null, "CZ")).toBe(false);
  });
});

describe("platform news on the pages", () => {
  const item = (id: number, day: string): PlatformArrival => ({
    id,
    day,
    title: `Title ${id}`,
    overview: "",
    poster_path: null,
    backdrop_path: null,
    release_date: "",
    vote_average: 0,
    vote_count: 0,
    genre_ids: [],
    media_type: "movie",
  });

  it("groups arrivals by day, newest day first, keeping their order within a day", () => {
    const days = arrivalsByDay([item(1, "2026-12-14"), item(2, "2026-12-15"), item(3, "2026-12-14")]);
    expect(days.map(({ day, items }) => [day, items.map(({ id }) => id)])).toEqual([
      ["2026-12-15", [2]],
      ["2026-12-14", [1, 3]],
    ]);
  });

  it("prints a day as the UTC day it is, in either language", () => {
    expect(formatDay("2026-12-01", "en")).toBe("1 December");
    expect(formatDay("2026-12-01", "cs", true)).toBe("1. prosince 2026");
    expect(formatMonth("2026-12-01", "en")).toBe("December 2026");
    expect(formatMonth("2026-12-01", "cs")).toBe("prosinec 2026");
  });

  it("is indexed only once it lists as many titles as a landing must", () => {
    const news = (count: number): PlatformNews => ({
      updated: "2026-12-15",
      region: "CZ",
      since: "2026-12-01",
      items: range(1, count).map((id) => item(id, "2026-12-15")),
    });
    expect(isIndexableNews(null)).toBe(false);
    expect(isIndexableNews(news(9))).toBe(false);
    expect(isIndexableNews(news(10))).toBe(true);
  });

  const tracked = (updated: string, since = "2026-01-01"): PlatformNews => ({ updated, region: "US", since, items: [] });

  it("knows the script's limits", () => {
    expect(NEWS_LIMIT).toBe(SCRIPT_NEWS_LIMIT);
    expect(PAGE_NEWS_DAYS).toBe(NEWS_DAYS);
  });

  it("calls a list that reached the limit the latest, not all", () => {
    const capped = { ...tracked("2026-12-15"), items: range(1, NEWS_LIMIT).map((id) => item(id, "2026-12-15")) };
    expect(isCappedNews(null)).toBe(false);
    expect(isCappedNews({ ...capped, items: capped.items.slice(1) })).toBe(false);
    expect(isCappedNews(capped)).toBe(true);
  });

  it("covers the thirty days up to the build's, from the day tracking began at the latest", () => {
    // The arrivals listed go back to the 16th: `arrivalsOf` keeps `today - first < NEWS_DAYS`.
    expect(newsWindow(tracked("2026-12-15"), "2026-12-15")).toEqual({ from: "2026-11-16", to: "2026-12-15" });
    expect(newsWindow(tracked("2026-12-20", "2026-12-14"), "2026-12-20")).toEqual({ from: "2026-12-14", to: "2026-12-20" });
    expect(newsWindow(null, "2026-12-20")).toEqual({ from: "2026-12-20", to: "2026-12-20" });
  });

  it("names the months the thirty days fall in, in either language", () => {
    expect(formatNewsWindow(tracked("2026-12-15"), "en", "2026-12-15")).toBe("November–December 2026");
    expect(formatNewsWindow(tracked("2026-12-15"), "cs", "2026-12-15")).toBe("listopad–prosinec 2026");
    expect(formatNewsWindow(tracked("2026-12-31"), "en", "2026-12-31")).toBe("December 2026");
    expect(formatNewsWindow(tracked("2027-01-02"), "en", "2027-01-02")).toBe("December 2026 – January 2027");
    expect(formatNewsWindow(tracked("2027-01-02"), "cs", "2027-01-02")).toBe("prosinec 2026 – leden 2027");
    // The first days of tracking cover only those days.
    expect(formatNewsWindow(tracked("2026-12-20", "2026-12-14"), "en", "2026-12-20")).toBe("December 2026");
    expect(formatNewsWindow(null, "cs", "2026-12-20")).toBe("prosinec 2026");
  });
});
