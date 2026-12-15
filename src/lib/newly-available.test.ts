import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  arrivalsUrl,
  formatArrivalDay,
  isArrivalIndex,
  loadArrivalIndex,
  newlyAvailable,
  type ArrivalIndex,
} from "./newly-available";
import type { WatchlistItem } from "./watchlist";

const day = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;

const item = (id: number, mediaType: "movie" | "tv", addedAt = "2026-11-01T00:00:00.000Z"): WatchlistItem => ({
  id,
  mediaType,
  title: `Title ${id}`,
  posterPath: null,
  voteAverage: 7,
  releaseDate: "2020-01-01",
  addedAt,
});

function index(services: ArrivalIndex["services"], region = "CZ", updated = "2026-12-20"): ArrivalIndex {
  return { v: 1, region, updated, services };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("arrivalsUrl", () => {
  it("names a file for the two regions the build tracks, and none for the rest", () => {
    expect(arrivalsUrl("CZ")).toBe("/data/arrivals-cz.json");
    expect(arrivalsUrl("US")).toBe("/data/arrivals-us.json");
    expect(arrivalsUrl("DE")).toBeNull();
  });
});

describe("isArrivalIndex", () => {
  it("takes the build's file for its own region and nothing else", () => {
    const good = index({ netflix: { movie: [[1, day("2026-12-19")]], tv: [] } });
    expect(isArrivalIndex(good, "CZ")).toBe(true);
    expect(isArrivalIndex(good, "US")).toBe(false);
    expect(isArrivalIndex({ ...good, v: 2 }, "CZ")).toBe(false);
    expect(isArrivalIndex(index({ netflix: { movie: [[1]], tv: [] } } as never), "CZ")).toBe(false);
    expect(isArrivalIndex(index({ netflix: { movie: [] } } as never), "CZ")).toBe(false);
    expect(isArrivalIndex(null, "CZ")).toBe(false);
  });
});

describe("newlyAvailable", () => {
  // The index's own day, unless a test says otherwise.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-20T09:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const arrivals = index({
    netflix: { movie: [[1, day("2026-12-19")], [2, day("2026-11-01")]], tv: [[3, day("2026-12-10")]] },
    "hbo-max": { movie: [[1, day("2026-12-05")]], tv: [] },
    oneplay: { movie: [[4, day("2026-12-15")]], tv: [] },
    // Not a Czech service: an index from another tree says nothing here.
    hulu: { movie: [[5, day("2026-12-18")]], tv: [] },
  });
  const watchlist = [item(1, "movie"), item(2, "movie"), item(3, "tv"), item(4, "movie"), item(5, "movie"), item(3, "movie")];

  it("matches saved titles by kind and id, newest arrival first", () => {
    const titles = newlyAvailable(arrivals, watchlist, []);
    expect(titles.map(({ item: { id, mediaType }, day: arrived }) => [mediaType, id, arrived])).toEqual([
      ["movie", 1, "2026-12-19"],
      ["movie", 4, "2026-12-15"],
      ["tv", 3, "2026-12-10"],
    ]);
  });

  it("names every service a title came to, dated by the latest", () => {
    const [first] = newlyAvailable(arrivals, watchlist, []);
    expect(first.platforms.map((platform) => platform.slug)).toEqual(["netflix", "hbo-max"]);
  });

  it("counts only the services chosen in settings, alternate ids included", () => {
    expect(newlyAvailable(arrivals, watchlist, [1899]).map(({ item: { id } }) => id)).toEqual([1]);
    const prime = index({ "prime-video": { movie: [[1, day("2026-12-19")]], tv: [] } });
    expect(newlyAvailable(prime, watchlist, [119])).toHaveLength(1);
    expect(newlyAvailable(prime, watchlist, [8])).toHaveLength(0);
  });

  it("forgets an arrival older than thirty days before the build's day", () => {
    const edge = index({ netflix: { movie: [[1, day("2026-11-20")], [2, day("2026-11-21")]], tv: [] } });
    expect(newlyAvailable(edge, watchlist, []).map(({ item: { id } }) => id)).toEqual([2]);
  });

  it("counts the thirty days back from today, so a file the deploys left behind falls silent", () => {
    // Deploys stopped on 20 December; it is now 5 January.
    const now = new Date("2027-01-05T09:00:00Z");
    const stale = index({ netflix: { movie: [[1, day("2026-12-06")], [2, day("2026-12-07")], [4, day("2026-12-19")]], tv: [] } });
    expect(newlyAvailable(stale, watchlist, [], undefined, now).map(({ item: { id } }) => id)).toEqual([4, 2]);
    expect(newlyAvailable(stale, watchlist, [], undefined, new Date("2027-02-01T00:00:00Z"))).toEqual([]);
  });

  it("counts from the file's day where the visitor's clock is behind it", () => {
    const edge = index({ netflix: { movie: [[1, day("2026-11-20")], [2, day("2026-11-21")]], tv: [] } });
    const behind = new Date("2026-12-18T09:00:00Z");
    expect(newlyAvailable(edge, watchlist, [], undefined, behind).map(({ item: { id } }) => id)).toEqual([2]);
  });

  it("counts from today when the file's day cannot be read", () => {
    const undated = index({ netflix: { movie: [[1, day("2026-11-19")], [2, day("2026-12-19")]], tv: [] } }, "CZ", "soon");
    expect(newlyAvailable(undated, watchlist, []).map(({ item: { id } }) => id)).toEqual([2]);
  });

  it("leaves out what was already watched", () => {
    const titles = newlyAvailable(arrivals, watchlist, [], (saved) => saved.id === 1);
    expect(titles.map(({ item: { id } }) => id)).toEqual([4, 3]);
  });

  it("reads a US index with the US services", () => {
    const us = index({ hulu: { movie: [[5, day("2026-12-18")]], tv: [] }, oneplay: { movie: [[4, day("2026-12-18")]], tv: [] } }, "US");
    expect(newlyAvailable(us, watchlist, []).map(({ item: { id } }) => id)).toEqual([5]);
  });

  it("shows at most twelve", () => {
    const many = index({ netflix: { movie: Array.from({ length: 20 }, (_, i): [number, number] => [100 + i, day("2026-12-19")]), tv: [] } });
    const saved = Array.from({ length: 20 }, (_, i) => item(100 + i, "movie"));
    expect(newlyAvailable(many, saved, [])).toHaveLength(12);
  });
});

describe("loadArrivalIndex", () => {
  it("reads the region's file", async () => {
    const body = index({ netflix: { movie: [], tv: [] } });
    const fetchMock = vi.fn<(url: string) => Promise<Response>>(async () => new Response(JSON.stringify(body)));
    vi.stubGlobal("fetch", fetchMock);
    await expect(loadArrivalIndex("CZ")).resolves.toEqual(body);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/data/arrivals-cz.json");
  });

  it("is silent when there is no file, it is not one, or the request fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 404 })));
    await expect(loadArrivalIndex("CZ")).resolves.toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{\"v\":1}")));
    await expect(loadArrivalIndex("CZ")).resolves.toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("offline"))));
    await expect(loadArrivalIndex("CZ")).resolves.toBeNull();
  });

  it("asks nothing for a region the build does not track", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(loadArrivalIndex("DE")).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("formatArrivalDay", () => {
  it("gives the day and month as each language writes them", () => {
    expect(formatArrivalDay("2026-12-15", "en")).toBe("Dec 15");
    expect(formatArrivalDay("2026-12-15", "cs")).toBe("15. 12.");
  });
});
