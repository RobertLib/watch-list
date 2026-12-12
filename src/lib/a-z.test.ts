import { describe, expect, it } from "vitest";
import { azGroups, azLetter, nameFromSlug } from "./a-z";

const entry = (id: number, name: string) => ({ id, name, href: `/movie/${id}` });

describe("azLetter", () => {
  it("files a name under its first letter, without accents", () => {
    expect(azLetter("Amélie", "en")).toBe("A");
    expect(azLetter("Élite", "en")).toBe("E");
    expect(azLetter("Čarodějky", "en")).toBe("C");
    expect(azLetter("the wire", "en")).toBe("T");
  });

  it("skips leading quotes and punctuation", () => {
    expect(azLetter('"Weird Al" Yankovic', "en")).toBe("W");
    expect(azLetter("...And Justice for All", "en")).toBe("A");
  });

  it("files digits and other scripts under #", () => {
    expect(azLetter("2001: A Space Odyssey", "en")).toBe("#");
    expect(azLetter("千と千尋の神隠し", "en")).toBe("#");
    expect(azLetter("", "en")).toBe("#");
  });

  it("keeps the Czech alphabet's own letters in Czech", () => {
    expect(azLetter("Čarodějky", "cs")).toBe("Č");
    expect(azLetter("Řád", "cs")).toBe("Ř");
    expect(azLetter("Chobotnice z 2. patra", "cs")).toBe("Ch");
    expect(azLetter("Cesta", "cs")).toBe("C");
    expect(azLetter("Ábel", "cs")).toBe("A");
  });
});

describe("azGroups", () => {
  it("groups by letter, in order, with # last", () => {
    const groups = azGroups(
      [entry(1, "Zodiac"), entry(2, "1917"), entry(3, "Alien"), entry(4, "Aliens"), entry(5, "Dune")],
      "en",
    );
    expect(groups.map((group) => group.letter)).toEqual(["A", "D", "Z", "#"]);
    expect(groups[0].entries.map((e) => e.name)).toEqual(["Alien", "Aliens"]);
    expect(groups[0].anchor).toBe("az-a");
    expect(groups[3].anchor).toBe("az-0-9");
  });

  it("orders Czech letters the Czech way", () => {
    const groups = azGroups(
      [entry(1, "Chobotnice"), entry(2, "Hra"), entry(3, "Čas"), entry(4, "Cesta"), entry(5, "Ivan")],
      "cs",
    );
    expect(groups.map((group) => group.letter)).toEqual(["C", "Č", "H", "Ch", "I"]);
    expect(new Set(groups.map((group) => group.anchor)).size).toBe(groups.length);
  });

  it("sorts numbers in names by value", () => {
    const [group] = azGroups([entry(1, "Saw 10"), entry(2, "Saw 2")], "en");
    expect(group.entries.map((e) => e.name)).toEqual(["Saw 2", "Saw 10"]);
  });
});

describe("nameFromSlug", () => {
  it("makes words of a slug without its id", () => {
    expect(nameFromSlug("the-dark-knight-155", 155)).toBe("The dark knight");
    expect(nameFromSlug("12345", 12345)).toBe("12345");
  });
});
