import { describe, expect, it } from "vitest";
import {
  MAX_TITLE_LENGTH,
  documentTitle,
  fitTitle,
  fitsWithSiteName,
  shortenTitle,
} from "./page-title";

/**
 * Bing's site scan reports a `<title>` past about 70 characters as too long.
 * The site's name is what a long title gives up first, and a page's own title
 * gives up its extras – never a piece of the name.
 */
describe("documentTitle", () => {
  it("puts the site's name after a title that has room for it", () => {
    expect(documentTitle("Fight Club (1999) – Where to Watch")).toBe(
      "Fight Club (1999) – Where to Watch | WatchList",
    );
  });

  it("leaves the site's name off a title it would push past the limit", () => {
    const title = "The Hunger Games: Mockingjay - Part 1 (2014) – Where to Watch";
    expect(fitsWithSiteName(title)).toBe(false);
    expect(documentTitle(title)).toBe(title);
  });

  it("does not name the site twice", () => {
    expect(documentTitle("WatchList")).toBe("WatchList");
  });

  it("never writes a branded title longer than the limit", () => {
    for (let length = 1; length <= 80; length++) {
      const title = "x".repeat(length);
      const written = documentTitle(title);
      if (written !== title) expect(written.length).toBeLessThanOrEqual(MAX_TITLE_LENGTH);
    }
  });
});

describe("fitTitle", () => {
  it("takes the first form that fits", () => {
    expect(fitTitle("x".repeat(70), "x".repeat(60), "x".repeat(50))).toBe("x".repeat(60));
  });

  it("falls back to the last, shortest form when none fits", () => {
    expect(fitTitle("x".repeat(90), "x".repeat(80))).toBe("x".repeat(80));
  });
});

describe("shortenTitle", () => {
  it("leaves a title that fits alone", () => {
    expect(shortenTitle("Movies Like Inception")).toBe("Movies Like Inception");
  });

  it("cuts a long one at a word, with an ellipsis, inside the limit", () => {
    const short = shortenTitle(
      "Movies Like Birds of Prey (and the Fantabulous Emancipation of One Harley Quinn)",
    );
    expect(short).toBe("Movies Like Birds of Prey (and the Fantabulous Emancipation of…");
    expect(short.length).toBeLessThanOrEqual(MAX_TITLE_LENGTH);
  });

  it("does not leave a dangling comma or colon before the ellipsis", () => {
    expect(
      shortenTitle("Movies Like The Chronicles of Narnia: The Lion, the Witch and the Wardrobe"),
    ).toBe("Movies Like The Chronicles of Narnia: The Lion, the Witch and…");
  });
});
