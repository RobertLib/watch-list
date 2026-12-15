import { describe, expect, it } from "vitest";
import {
  MAX_NOT_INTERESTED,
  addNotInterested,
  isNotInterested,
  removeNotInterested,
  sanitizeNotInterested,
} from "./not-interested";

const dune = { id: 693134, mediaType: "movie" as const, title: "Dune: Part Two", posterPath: "/dune.jpg" };

describe("sanitizeNotInterested", () => {
  it("keeps what it can address and repairs the rest field by field", () => {
    expect(sanitizeNotInterested([
      { ...dune, hiddenAt: "2026-12-01T10:00:00.000Z" },
      { id: 1396, mediaType: "tv", title: 7, posterPath: "https://evil.example/x.jpg", hiddenAt: "soon" },
      { id: 693134, mediaType: "movie", title: "Duplicate" },
      { id: -1, mediaType: "movie" },
      { id: 2, mediaType: "person" },
      "Dune",
      null,
    ])).toEqual([
      { ...dune, hiddenAt: "2026-12-01T10:00:00.000Z" },
      { id: 1396, mediaType: "tv", title: "", posterPath: null, hiddenAt: "" },
    ]);
    expect(sanitizeNotInterested({ "movie-1": true })).toEqual([]);
  });

  it("keeps a poster in the form a build-time snapshot writes it, and nothing else of that scheme", () => {
    const posters = sanitizeNotInterested([
      { id: 1, mediaType: "movie", posterPath: "tmdb:kqjL17yufvn9OVLyXYpvtyrFfak.jpg" },
      { id: 2, mediaType: "movie", posterPath: "/kqjL17yufvn9OVLyXYpvtyrFfak.jpg" },
      { id: 3, mediaType: "movie", posterPath: "tmdb://evil.example/x.jpg" },
      { id: 4, mediaType: "movie", posterPath: "tmdb:../x.jpg" },
    ]).map((entry) => entry.posterPath);

    expect(posters).toEqual(["tmdb:kqjL17yufvn9OVLyXYpvtyrFfak.jpg", "/kqjL17yufvn9OVLyXYpvtyrFfak.jpg", null, null]);
  });

  it("keeps the newest entries when there are too many", () => {
    const many = Array.from({ length: MAX_NOT_INTERESTED + 5 }, (_, index) => ({
      id: index + 1, mediaType: "movie", title: `Film ${index + 1}`,
    }));
    const kept = sanitizeNotInterested(many);
    expect(kept).toHaveLength(MAX_NOT_INTERESTED);
    expect(kept[0].id).toBe(1);
  });
});

describe("hiding and bringing back", () => {
  it("puts the newest at the front, once", () => {
    const first = addNotInterested([], dune, "2026-12-01T10:00:00.000Z");
    const second = addNotInterested(first, { ...dune, id: 1, title: "Other" }, "2026-12-02T10:00:00.000Z");
    const again = addNotInterested(second, dune, "2026-12-03T10:00:00.000Z");

    expect(again.map((entry) => entry.id)).toEqual([693134, 1]);
    expect(again[0].hiddenAt).toBe("2026-12-03T10:00:00.000Z");
    expect(isNotInterested(again, 693134, "movie")).toBe(true);
    expect(isNotInterested(again, 693134, "tv")).toBe(false);
  });

  it("brings one back without touching the others", () => {
    const list = addNotInterested(addNotInterested([], dune), { ...dune, id: 1 });
    expect(removeNotInterested(list, 693134, "movie").map((entry) => entry.id)).toEqual([1]);
  });
});
