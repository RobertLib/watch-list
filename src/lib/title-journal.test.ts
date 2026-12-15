import { describe, expect, it } from "vitest";
import {
  EMPTY_ENTRY,
  MAX_RECOMMENDED_BY_LENGTH,
  journalEntryFor,
  sanitizeTitleJournal,
  updateJournal,
} from "./title-journal";

const NOW = "2026-12-15T10:00:00.000Z";

describe("sanitizeTitleJournal", () => {
  it("keeps what it can address, repairs the rest and drops what is empty", () => {
    expect(sanitizeTitleJournal({
      "movie-550": {
        note: "  Watched with Jana.\r\n\n\n\nThe ending!\u0000  ",
        recommendedBy: "Petr‮\n Novák",
        rewatches: ["2026-01-02", "2026-03-04", "2026-01-02", "yesterday", "2026-02-30", 7],
        onHold: "yes",
        updatedAt: NOW,
      },
      "tv-1396": { onHold: true },
      "tv-2": { note: "   ", rewatches: [] },
      "person-1": { note: "Not a title" },
      "movie-x": { note: "No id" },
      "movie-3": "A note, not an entry",
    })).toEqual({
      "movie-550": {
        note: "Watched with Jana.\n\nThe ending!",
        recommendedBy: "Petr Novák",
        rewatches: ["2026-03-04", "2026-01-02"],
        onHold: false,
        updatedAt: NOW,
      },
      "tv-1396": { ...EMPTY_ENTRY, onHold: true },
    });
    expect(sanitizeTitleJournal([{ note: "x" }])).toEqual({});
  });

  it("cuts a name to its length", () => {
    const journal = sanitizeTitleJournal({ "movie-1": { recommendedBy: "x".repeat(100) } });
    expect(journal["movie-1"].recommendedBy).toHaveLength(MAX_RECOMMENDED_BY_LENGTH);
  });
});

describe("updateJournal", () => {
  it("changes one field and keeps the others", () => {
    const first = updateJournal({}, 550, "movie", { note: "Great" }, NOW);
    const second = updateJournal(first, 550, "movie", { recommendedBy: "Jana" }, NOW);

    expect(journalEntryFor(second, 550, "movie")).toEqual({
      ...EMPTY_ENTRY, note: "Great", recommendedBy: "Jana", updatedAt: NOW,
    });
    expect(journalEntryFor(second, 550, "tv")).toBe(EMPTY_ENTRY);
  });

  it("removes an entry once nothing is left in it", () => {
    const journal = updateJournal({}, 1396, "tv", { onHold: true }, NOW);
    expect(updateJournal(journal, 1396, "tv", { onHold: false }, NOW)).toEqual({});
  });
});
