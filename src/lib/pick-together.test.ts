import { describe, expect, it } from "vitest";
import {
  PICK_OVERVIEW_LENGTH,
  decodeAnswers,
  encodeAnswers,
  encodePickProgress,
  parsePickProgress,
  pickAnswersFromHistory,
  pickMatch,
  pickProgressKey,
  pickRoundHref,
  readPickState,
  sanitizePickName,
  shortOverview,
  withPickAnswer,
  withoutLastPickAnswer,
} from "./pick-together";

const params = (query: string) => new URLSearchParams(query);
const DECK = "m550.m27205.t1396";

describe("the answers", () => {
  it("are one digit per card, and nothing unless they fit the deck", () => {
    expect(encodeAnswers([true, false, true])).toBe("101");
    expect(decodeAnswers("101", 3)).toEqual([true, false, true]);
    expect(decodeAnswers("10", 3)).toBeNull();
    expect(decodeAnswers("1x1", 3)).toBeNull();
    expect(decodeAnswers("", 0)).toBeNull();
  });
});

describe("readPickState", () => {
  it("is the start without a deck", () => {
    expect(readPickState(params(""))).toEqual({ kind: "start" });
  });

  it("is an invitation with the first answers, and the comparison with both", () => {
    const invite = readPickState(params(`deck=${DECK}&a=101&an=Petr`));
    expect(invite).toMatchObject({
      kind: "invite",
      round: {
        deck: [
          { id: 550, mediaType: "movie" },
          { id: 27205, mediaType: "movie" },
          { id: 1396, mediaType: "tv" },
        ],
        first: [true, false, true],
        firstName: "Petr",
        second: null,
      },
    });
    expect(readPickState(params(`deck=${DECK}&a=101&b=011&bn=Jana`))).toMatchObject({
      kind: "result",
      round: { second: [false, true, true], secondName: "Jana" },
    });
  });

  it("calls a link broken rather than misread it", () => {
    // Answers that do not fit, a deck that lost a card in a chat app, no answers.
    expect(readPickState(params(`deck=${DECK}&a=10`)).kind).toBe("broken");
    expect(readPickState(params(`deck=m550.x27205.t1396&a=101`)).kind).toBe("broken");
    expect(readPickState(params(`deck=${DECK}`)).kind).toBe("broken");
    expect(readPickState(params(`deck=${DECK}&a=101&b=1`)).kind).toBe("broken");
  });

  it("treats a name as hostile text", () => {
    expect(sanitizePickName("  Petr‮\u0000 ")).toBe("Petr");
    expect(sanitizePickName("x".repeat(50))).toHaveLength(30);
  });
});

describe("pickRoundHref", () => {
  it("writes a round the way readPickState reads it", () => {
    const round = {
      deck: [
        { id: 550, mediaType: "movie" as const },
        { id: 1396, mediaType: "tv" as const },
      ],
      first: [true, false],
      firstName: "Petr",
      second: [true, true],
      secondName: "",
    };
    const href = pickRoundHref(round);
    expect(href).toBe("/pick?deck=m550.t1396&a=10&an=Petr&b=11");
    expect(readPickState(new URL(href, "https://example.com").searchParams)).toEqual({ kind: "result", round });
    expect(pickRoundHref({ ...round, second: null, secondName: "Jana" })).toBe("/pick?deck=m550.t1396&a=10&an=Petr");
  });
});

describe("pickMatch", () => {
  it("sorts the deck into both, only the first and only the second", () => {
    const deck = [1, 2, 3, 4].map((id) => ({ id, mediaType: "movie" as const }));
    const match = pickMatch(deck, [true, true, false, false], [true, false, true, false]);
    expect(match.both.map((ref) => ref.id)).toEqual([1]);
    expect(match.onlyFirst.map((ref) => ref.id)).toEqual([2]);
    expect(match.onlySecond.map((ref) => ref.id)).toEqual([3]);
  });
});

describe("shortOverview", () => {
  it("cuts a long overview at a word", () => {
    const long = "word ".repeat(100).trim();
    const short = shortOverview(long);
    expect(short.length).toBeLessThanOrEqual(PICK_OVERVIEW_LENGTH + 1);
    expect(short).toMatch(/word…$/);
    expect(shortOverview("Short.")).toBe("Short.");
  });
});

describe("a round in progress", () => {
  const progress = { deck: DECK, history: [[0, true], [2, false]] as const, done: false };

  it("is kept and read back as it was", () => {
    expect(parsePickProgress(encodePickProgress(progress), 3)).toEqual(progress);
  });

  it("is nothing when it does not fit the deck or answers a card twice", () => {
    expect(parsePickProgress(encodePickProgress(progress), 2)).toBeNull();
    expect(parsePickProgress(JSON.stringify({ deck: DECK, history: [[0, 1], [0, 0]], done: false }))).toBeNull();
    expect(parsePickProgress(JSON.stringify({ deck: DECK, history: [[0, 2]], done: false }))).toBeNull();
    expect(parsePickProgress(JSON.stringify({ deck: "", history: [], done: false }))).toBeNull();
    expect(parsePickProgress("{not json")).toBeNull();
    expect(parsePickProgress(null)).toBeNull();
  });

  it("takes one answer per card, and Back takes the last one", () => {
    const answered = withPickAnswer(progress, 1, true);
    expect(answered.history).toEqual([[0, true], [2, false], [1, true]]);
    expect(withPickAnswer(answered, 1, false)).toBe(answered);
    expect(withoutLastPickAnswer(answered)).toEqual(progress);
    const done = { ...answered, done: true };
    expect(withPickAnswer(done, 3, true)).toBe(done);
    expect(withoutLastPickAnswer(done)).toBe(done);
  });

  it("makes the answer sheet, a card never answered a no", () => {
    expect(pickAnswersFromHistory(progress.history, 3)).toEqual([true, false, false]);
  });

  it("is kept per invitation for the second person", () => {
    expect(pickProgressKey("second", DECK, "101")).not.toBe(pickProgressKey("second", DECK, "100"));
    expect(pickProgressKey("first")).toBe("pick-progress:first");
  });
});
