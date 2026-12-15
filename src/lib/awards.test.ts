import { describe, expect, it } from "vitest";
import { AWARDS, awardsFor, findAward, latestYear, titleAwards, type Award } from "./awards";

const award = (slug: string): Award => {
  const found = findAward(slug);
  if (!found) throw new Error(`no award ${slug}`);
  return found;
};

const yearsOf = (slug: string) => award(slug).winners.map((winner) => winner.year);

describe("the award lists", () => {
  it("have every Best Picture winner: a ceremony a year, two in 1930 and none in 1933", () => {
    const years = yearsOf("oscar-best-picture");
    expect(years).toHaveLength(98);
    expect(years.filter((year) => year === 1930)).toHaveLength(2);
    const expected = Array.from({ length: 2026 - 1929 + 1 }, (_, i) => 1929 + i).filter(
      (year) => year !== 1933,
    );
    expect([...new Set(years)]).toEqual(expected);
  });

  it("have a winner for every year of the other awards, oldest first", () => {
    expect(yearsOf("oscar-international-feature")).toHaveLength(78);
    expect(yearsOf("czech-lion-best-film")).toEqual(
      Array.from({ length: 2025 - 1993 + 1 }, (_, i) => 1993 + i),
    );
    for (const { slug, winners } of AWARDS) {
      const years = winners.map((winner) => winner.year);
      expect(years, slug).toEqual([...years].sort((a, b) => a - b));
      const keys = winners.map((winner) => `${winner.year}:${winner.id}`);
      expect(new Set(keys).size, slug).toBe(keys.length);
    }
  });

  it("keep the latest year's nominees apart from its winner", () => {
    for (const entry of AWARDS) {
      const winners = entry.winners.filter((winner) => winner.year === entry.nominees.year);
      expect(winners.length, entry.slug).toBeGreaterThan(0);
      for (const winner of winners) expect(entry.nominees.ids, entry.slug).not.toContain(winner.id);
      expect(latestYear(entry)).toBe(entry.nominees.year);
    }
  });

  it("say where a winner is the other kind than its award", () => {
    const burningBush = award("czech-lion-best-film").winners.find((winner) => winner.year === 2013);
    expect(burningBush).toEqual({ year: 2013, id: 59149, mediaType: "tv" });
  });

  it("list each Emmy win once, with its genre: 1957's two comedies are comedy winners only", () => {
    const drama = award("emmy-drama-series").winners;
    const comedy = award("emmy-comedy-series").winners;
    const comedyIds = new Set(comedy.map((winner) => winner.id));
    expect(drama.filter((winner) => comedyIds.has(winner.id))).toEqual([]);
    expect(drama.some((winner) => winner.year === 1957)).toBe(false);
    expect(comedy.filter((winner) => winner.year === 1957).map((winner) => winner.id)).toEqual([11747, 11389]);
    expect(titleAwards("tv", 11389).map(({ award: found, won }) => [found.slug, won])).toEqual([
      ["emmy-comedy-series", [1957]],
    ]);
  });

  it("say the 2023 Emmys were held in January 2024", () => {
    const note = award("emmy-drama-series").yearNote;
    expect(note.en).toContain("January 2024");
    expect(note.cs).toContain("v lednu 2024");
    expect(award("emmy-comedy-series").yearNote).toBe(note);
  });

  it("keep one id per Czech Lion nominee", () => {
    // "Promise, I'll Be Fine" is one title (Hore je nebo, v doline som ja),
    // checked against TMDB: four nominees beside the winner.
    expect(award("czech-lion-best-film").nominees).toEqual({
      year: 2025,
      ids: [1157322, 1481097, 1361935, 1483477],
    });
  });
});

describe("awardsFor", () => {
  it("puts the Czech Lion second in Czech, last in English", () => {
    expect(awardsFor("en").map((entry) => entry.slug).at(-1)).toBe("emmy-comedy-series");
    expect(awardsFor("cs").map((entry) => entry.slug).slice(0, 2)).toEqual([
      "oscar-best-picture",
      "czech-lion-best-film",
    ]);
    expect(awardsFor("cs")).toHaveLength(AWARDS.length);
  });
});

describe("titleAwards", () => {
  it("finds every award a title won, and a nomination of the latest year", () => {
    expect(
      titleAwards("movie", 496243).map(({ award: found, won, nominated }) => [found.slug, won, nominated]),
    ).toEqual([
      ["oscar-best-picture", [2020], null],
      ["oscar-international-feature", [2020], null],
    ]);
    expect(titleAwards("tv", 1396).map(({ won }) => won)).toEqual([[2013, 2014]]);
    expect(
      titleAwards("movie", 1220564).map(({ award: found, nominated }) => [found.slug, nominated]),
    ).toEqual([
      ["oscar-best-picture", 2026],
      ["oscar-international-feature", 2026],
    ]);
  });

  it("does not mix a film up with a series of the same id", () => {
    expect(titleAwards("movie", 1396)).toEqual([]);
    expect(titleAwards("movie", 59149)).toEqual([]);
    expect(titleAwards("tv", 59149).map(({ award: found }) => found.slug)).toEqual(["czech-lion-best-film"]);
  });
});
