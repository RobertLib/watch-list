import { describe, expect, it } from "vitest";
import type { MovieDetails, TVShowDetails, WatchProvider } from "@/types/tmdb";
import {
  awardPage,
  awardTitle,
  awardTitleKeys,
  streamingShare,
  titleKey,
  type AwardTitle,
} from "./award-page";
import type { Award } from "./awards";

const provider = (provider_id: number, provider_name: string): WatchProvider => ({
  provider_id,
  provider_name,
  logo_path: "/logo.png",
  display_priority: 1,
});

function film(overrides: Partial<MovieDetails> = {}): MovieDetails {
  return {
    id: 496243,
    title: "Parazit",
    release_date: "2019-05-30",
    poster_path: "/p.jpg",
    vote_average: 8.5,
    "watch/providers": { id: 496243, results: {} },
    ...overrides,
  } as MovieDetails;
}

const AWARD: Award = {
  slug: "test-award",
  family: "emmy",
  mediaType: "tv",
  name: { en: "Test Award", cs: "Testovací cena" },
  nameCsAccusative: "testovací cenu",
  title: { en: "Every Test Award Winner", cs: "Všichni vítězové testovací ceny" },
  yearNote: { en: "", cs: "" },
  winners: [
    { year: 2024, id: 1, mediaType: "tv" },
    { year: 2025, id: 2, mediaType: "tv" },
    { year: 2025, id: 3, mediaType: "movie" },
    { year: 2026, id: 1, mediaType: "tv" },
  ],
  nominees: { year: 2026, ids: [4, 5] },
};

const title = (mediaType: "movie" | "tv", id: number, streaming: string[] = []): AwardTitle => ({
  id,
  mediaType,
  title: `Title ${id}`,
  slug: `title-${id}`,
  year: 2020,
  releaseDate: "2020-01-01",
  posterPath: null,
  voteAverage: 7,
  streaming,
  platforms: [],
  paid: false,
});

describe("awardTitle", () => {
  it("reads where it streams in the page's own region, the tree's services first", () => {
    const details = film({
      "watch/providers": {
        id: 496243,
        results: {
          CZ: {
            link: "",
            flatrate: [
              provider(2412, "Sky Showtime Amazon Channel"),
              provider(1773, "SkyShowtime"),
              provider(8, "Netflix"),
            ],
            rent: [provider(2, "Apple TV")],
          },
          US: { link: "", flatrate: [provider(1899, "HBO Max")] },
        },
      },
    });

    const cs = awardTitle("movie", details, "cs");
    expect(cs).toMatchObject({
      title: "Parazit",
      slug: "parazit-496243",
      year: 2019,
      releaseDate: "2019-05-30",
      platforms: ["netflix"],
      paid: true,
    });
    expect(cs.streaming[0]).toBe("Netflix");
    expect(cs.streaming).toHaveLength(2);
    expect(awardTitle("movie", details, "en")).toMatchObject({
      streaming: ["HBO Max"],
      platforms: ["hbo-max"],
      paid: false,
    });
  });

  it("takes a series' name and first air date", () => {
    const show = {
      id: 1396,
      name: "Perníkový táta",
      first_air_date: "2008-01-20",
      poster_path: null,
      vote_average: 8.9,
    } as TVShowDetails;
    expect(awardTitle("tv", show, "cs")).toMatchObject({
      title: "Perníkový táta",
      year: 2008,
      streaming: [],
      paid: false,
    });
  });
});

describe("awardPage", () => {
  it("asks for each title once, nominees with the award's kind", () => {
    expect(awardTitleKeys(AWARD).map(({ mediaType, id }) => titleKey(mediaType, id))).toEqual([
      "tv:1",
      "tv:2",
      "movie:3",
      "tv:4",
      "tv:5",
    ]);
  });

  it("lists the winners newest first, and the latest year's field with its winner first", () => {
    const titles = new Map(
      [title("tv", 1, ["Netflix"]), title("tv", 2), title("movie", 3, ["HBO Max"]), title("tv", 4), title("tv", 5)].map(
        (entry) => [titleKey(entry.mediaType, entry.id), entry],
      ),
    );
    const page = awardPage(AWARD, titles);
    expect(page.winners.map((row) => [row.year, row.title.id])).toEqual([
      [2026, 1],
      [2025, 2],
      [2025, 3],
      [2024, 1],
    ]);
    expect(page.nominees.map((row) => [row.title.id, row.winner])).toEqual([
      [1, true],
      [4, false],
      [5, false],
    ]);
    expect(page.nomineeYear).toBe(2026);
    // Each title once: the series that won twice is one of three.
    expect(streamingShare(page)).toEqual({ streaming: 2, total: 3 });
  });

  it("leaves out a title the build could not read", () => {
    const titles = new Map([[titleKey("tv", 1), title("tv", 1)]]);
    const page = awardPage(AWARD, titles);
    expect(page.winners.map((row) => row.year)).toEqual([2026, 2024]);
    expect(page.nominees.map((row) => row.title.id)).toEqual([1]);
  });
});
