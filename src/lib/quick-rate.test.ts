import { describe, expect, it } from "vitest";
import {
  CZECH_STARTERS,
  QUICK_RATE_POOL_SIZE,
  QUICK_RATE_SCORES,
  franchiseKey,
  parseQuickRateAnswers,
  quickRateKey,
  quickRateSaid,
  starterMediaItem,
  starterPool,
  type QuickRateTitle,
} from "./quick-rate";

let nextId = 1;
const title = (originalTitle: string, mediaType: "movie" | "tv" = "movie", id = nextId++): QuickRateTitle => ({
  id,
  mediaType,
  title: originalTitle,
  originalTitle,
  releaseDate: "2010-07-15",
  posterPath: "/p.jpg",
  voteAverage: 8,
  genreIds: [878],
});

const names = (pool: QuickRateTitle[]) => pool.map((entry) => entry.originalTitle);

describe("franchiseKey", () => {
  it("names a franchise by its first real word", () => {
    expect(franchiseKey("Avengers: Endgame")).toBe("avengers");
    expect(franchiseKey("The Avengers")).toBe("avengers");
    expect(franchiseKey("Deadpool & Wolverine")).toBe(franchiseKey("Deadpool"));
    expect(franchiseKey("Iron Man 3")).toBe(franchiseKey("Iron Man"));
    expect(franchiseKey("The Lord of the Rings: The Return of the King")).toBe("lord");
    expect(franchiseKey("Harry Potter and the Chamber of Secrets")).toBe("harry");
    expect(franchiseKey("Spider-Man: No Way Home")).toBe("spider-man");
    expect(franchiseKey("S tebou mě baví svět")).toBe("tebou");
    expect(franchiseKey("It")).toBe("it");
  });
});

describe("starterPool", () => {
  it("deals the sources in turn, the tree's own titles among them in Czech", () => {
    const sources = {
      movies: [title("Inception"), title("Interstellar"), title("Fight Club")],
      recent: [title("Oppenheimer")],
      shows: [title("Breaking Bad", "tv")],
      local: [title("Pelíšky"), title("Kolja")],
    };
    expect(names(starterPool(sources, "cs"))).toEqual([
      "Inception", "Pelíšky", "Breaking Bad", "Oppenheimer", "Kolja", "Interstellar",
      // A source that has run out passes its turn.
      "Fight Club",
    ]);
    expect(names(starterPool(sources, "en"))).toEqual([
      "Inception", "Interstellar", "Breaking Bad", "Oppenheimer", "Fight Club",
    ]);
  });

  it("deals each title and each franchise once", () => {
    const inception = title("Inception");
    const pool = starterPool(
      {
        movies: [title("The Avengers"), title("Avengers: Endgame"), inception, title("Iron Man"), title("Iron Man 3")],
        recent: [{ ...inception }],
        shows: [],
        local: [],
      },
      "en",
    );
    expect(names(pool)).toEqual(["The Avengers", "Inception", "Iron Man"]);
  });

  it("keeps a series apart from a film of the same name", () => {
    const pool = starterPool(
      { movies: [title("Fargo")], recent: [], shows: [title("Fargo", "tv")], local: [] },
      "en",
    );
    expect(pool.map(quickRateKey)).toHaveLength(2);
  });

  it(`stops at ${QUICK_RATE_POOL_SIZE} cards`, () => {
    const many = Array.from({ length: 100 }, (_, i) => title(`Film${i}`));
    expect(starterPool({ movies: many, recent: [], shows: [], local: [] }, "en")).toHaveLength(QUICK_RATE_POOL_SIZE);
  });
});

describe("the answers", () => {
  it("save scores out of ten, the lowest below the recommender's floor for a seed", () => {
    expect(QUICK_RATE_SCORES.map((score) => score.value)).toEqual([3, 6, 8, 10]);
  });

  it("write a title to the lists the way a title page does", () => {
    expect(starterMediaItem(title("Inception", "movie", 27205))).toMatchObject({
      id: 27205,
      media_type: "movie",
      title: "Inception",
      poster_path: "/p.jpg",
      release_date: "2010-07-15",
      genre_ids: [878],
    });
  });
});

describe("CZECH_STARTERS", () => {
  it("names each title once", () => {
    const keys = CZECH_STARTERS.map(([id, mediaType]) => `${mediaType}-${id}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBeGreaterThanOrEqual(30);
  });
});

describe("parseQuickRateAnswers", () => {
  const ref = (id: number) => ({ id, mediaType: "movie" as const, title: `Film ${id}` });

  it("reads back what the page kept, and counts the ratings and the watchlist", () => {
    const answers = [
      { kind: "rated", ref: ref(1), value: 8, wasWatched: false },
      { kind: "queued", ref: ref(2) },
      { kind: "skipped", ref: ref(3) },
    ] as const;
    const parsed = parseQuickRateAnswers(JSON.stringify(answers));
    expect(parsed).toEqual(answers);
    expect(quickRateSaid(parsed)).toBe(2);
  });

  it("leaves out anything malformed, and a title answered twice keeps its first answer", () => {
    const parsed = parseQuickRateAnswers(
      JSON.stringify([
        { kind: "rated", ref: ref(1), value: 7, wasWatched: false },
        { kind: "rated", ref: ref(2), value: 10, wasWatched: true },
        { kind: "queued", ref: ref(2) },
        { kind: "liked", ref: ref(3) },
        { kind: "skipped", ref: { id: -1, mediaType: "movie" } },
        { kind: "skipped", ref: { id: 4, mediaType: "book" } },
      ]),
    );
    expect(parsed).toEqual([{ kind: "rated", ref: ref(2), value: 10, wasWatched: true }]);
    expect(parseQuickRateAnswers("{")).toEqual([]);
    expect(parseQuickRateAnswers(null)).toEqual([]);
  });
});
