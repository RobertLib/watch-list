import { pickHref } from "./routes";
import { decodeSharedList, encodeSharedList, sanitizeSharedListTitle, type SharedListRef } from "./shared-list";
import type { MediaItem, MediaType } from "@/types/tmdb";

/**
 * Picking together – `/pick`: two people go through the same twenty films or
 * series, each saying "yes" or "no" on their own, and the titles both said yes
 * to are the evening's shortlist.
 *
 * Nothing is stored anywhere but the link. The first person's round ends in an
 * address that carries the deck and their answers; the second opens it, answers
 * the same deck without seeing the first person's answers, and the page
 * compares the two. Their result is a link too, which goes back to the first.
 *
 *   /pick?deck=m550.m27205.t1396&a=101&an=Petr      – waiting for the second
 *   /pick?deck=…&a=101&an=Petr&b=110&bn=Jana         – both, compared
 *
 * The answers are one digit per card, in the deck's order: "1" yes, "0" no.
 */

export const PICK_DECK_SIZE = 20;

/** A name is a signature on a link, not a list title: short. */
export const MAX_PICK_NAME_LENGTH = 30;

export type PickDeckKind = "movie" | "tv";

/** One card of a deck as the build reads it. */
export interface PickCard {
  id: number;
  mediaType: MediaType;
  title: string;
  releaseDate: string;
  posterPath: string | null;
  voteAverage: number;
  overview: string;
}

export interface PickRound {
  deck: SharedListRef[];
  /** The first person's answers, one per card of `deck`. */
  first: boolean[];
  firstName: string;
  /** The second person's, once they have answered. */
  second: boolean[] | null;
  secondName: string;
}

export type PickState =
  | { kind: "start" }
  /** A link from the first person, for the second to answer. */
  | { kind: "invite"; round: PickRound }
  /** Both answered: the comparison. */
  | { kind: "result"; round: PickRound }
  /** A link that lost something on its way – a deck without answers that fit it. */
  | { kind: "broken" };

export function encodeAnswers(answers: readonly boolean[]): string {
  return answers.map((answer) => (answer ? "1" : "0")).join("");
}

/** One digit per card, or nothing at all: half an answer sheet compares nothing. */
export function decodeAnswers(value: string | null | undefined, length: number): boolean[] | null {
  if (!value || length === 0 || value.length !== length || !/^[01]+$/.test(value)) return null;
  return [...value].map((digit) => digit === "1");
}

export function sanitizePickName(value: unknown): string {
  return sanitizeSharedListTitle(value).slice(0, MAX_PICK_NAME_LENGTH).trim();
}

/**
 * What the address says. The deck is decoded the way a shared list is (and
 * capped the same way); the answers have to fit the deck that survived, or the
 * link is broken rather than quietly misread.
 */
export function readPickState(params: { get(name: string): string | null }): PickState {
  const encodedDeck = params.get("deck");
  if (!encodedDeck) return { kind: "start" };

  const deck = decodeSharedList(encodedDeck);
  // A deck that lost a card in transit would shift every answer after it.
  if (deck.length === 0 || encodeSharedList(deck) !== encodedDeck) return { kind: "broken" };
  const first = decodeAnswers(params.get("a"), deck.length);
  if (!first) return { kind: "broken" };

  const round: PickRound = {
    deck,
    first,
    firstName: sanitizePickName(params.get("an")),
    second: null,
    secondName: sanitizePickName(params.get("bn")),
  };
  if (!params.get("b")) return { kind: "invite", round };
  const second = decodeAnswers(params.get("b"), deck.length);
  return second ? { kind: "result", round: { ...round, second } } : { kind: "broken" };
}

export function pickRoundHref(round: PickRound): string {
  return pickHref({
    deck: encodeSharedList(round.deck),
    first: encodeAnswers(round.first),
    firstName: round.firstName || undefined,
    second: round.second ? encodeAnswers(round.second) : undefined,
    secondName: round.second ? round.secondName || undefined : undefined,
  });
}

/**
 * A round being answered, kept in the tab's session storage so that a refresh
 * or a stray Back does not cost twenty answers. Nothing leaves the tab: the
 * link is still the only thing that travels.
 */
export type PickAnswer = readonly [index: number, yes: boolean];

export interface PickProgress {
  /** The encoded deck the answers belong to – a deck rebuilt since is a new round. */
  deck: string;
  /** Deck positions and answers in the order given, so Back takes the last one. */
  history: readonly PickAnswer[];
  /** Answered to the end: the link (or the comparison) is what is left to show. */
  done: boolean;
}

/**
 * Where a round's progress is kept: one start per tab for the first person,
 * whose deck is checked against the page's own; one per invitation for the
 * second, by the deck and the first answers that make it that invitation.
 */
export function pickProgressKey(role: "first"): string;
export function pickProgressKey(role: "second", deck: string, first: string): string;
export function pickProgressKey(role: "first" | "second", deck?: string, first?: string): string {
  return role === "first" ? "pick-progress:first" : `pick-progress:second:${deck}:${first}`;
}

export function encodePickProgress(progress: PickProgress): string {
  return JSON.stringify({
    deck: progress.deck,
    history: progress.history.map(([index, yes]) => [index, yes ? 1 : 0]),
    done: progress.done,
  });
}

/**
 * Progress as a tab kept it, or null. Strict, since it decides which cards are
 * left: every position answered once, and – given the deck's length – inside
 * the deck.
 */
export function parsePickProgress(raw: string | null, length?: number): PickProgress | null {
  if (!raw) return null;
  let stored: unknown;
  try {
    stored = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof stored !== "object" || stored === null) return null;
  const { deck, history, done } = stored as Record<string, unknown>;
  if (typeof deck !== "string" || !deck || !Array.isArray(history)) return null;

  const answers: PickAnswer[] = [];
  const seen = new Set<number>();
  for (const entry of history) {
    if (!Array.isArray(entry) || entry.length !== 2) return null;
    const [index, yes] = entry;
    if (!Number.isInteger(index) || index < 0 || seen.has(index) || (yes !== 0 && yes !== 1)) return null;
    if (length !== undefined && index >= length) return null;
    seen.add(index);
    answers.push([index, yes === 1]);
  }
  return { deck, history: answers, done: done === true };
}

/** One more answer – unless that card has one already or the round is over. */
export function withPickAnswer(progress: PickProgress, index: number, yes: boolean): PickProgress {
  if (progress.done || progress.history.some(([answered]) => answered === index)) return progress;
  return { ...progress, history: [...progress.history, [index, yes]] };
}

/** Back: the last answer taken away, while the round is still being answered. */
export function withoutLastPickAnswer(progress: PickProgress): PickProgress {
  if (progress.done || progress.history.length === 0) return progress;
  return { ...progress, history: progress.history.slice(0, -1) };
}

/** The answer sheet the link carries: one per card, a card never answered a no. */
export function pickAnswersFromHistory(history: readonly PickAnswer[], length: number): boolean[] {
  const answers = Array.from({ length }, () => false);
  for (const [index, yes] of history) if (index < length) answers[index] = yes;
  return answers;
}

export interface PickMatch {
  /** Yes from both, in the deck's order. The point of it all. */
  both: SharedListRef[];
  onlyFirst: SharedListRef[];
  onlySecond: SharedListRef[];
}

export function pickMatch(deck: readonly SharedListRef[], first: readonly boolean[], second: readonly boolean[]): PickMatch {
  const match: PickMatch = { both: [], onlyFirst: [], onlySecond: [] };
  deck.forEach((ref, index) => {
    if (first[index] && second[index]) match.both.push(ref);
    else if (first[index]) match.onlyFirst.push(ref);
    else if (second[index]) match.onlySecond.push(ref);
  });
  return match;
}

export function cardFromMediaItem(item: MediaItem): PickCard {
  return {
    id: item.id,
    mediaType: item.media_type,
    title: item.title,
    releaseDate: item.release_date ?? "",
    posterPath: item.poster_path,
    voteAverage: item.vote_average ?? 0,
    overview: item.overview ?? "",
  };
}

/** What a card's "want to watch" saves. */
export function cardMediaItem(card: PickCard): MediaItem {
  return {
    id: card.id,
    title: card.title,
    overview: card.overview,
    poster_path: card.posterPath,
    backdrop_path: null,
    release_date: card.releaseDate,
    vote_average: card.voteAverage,
    vote_count: 0,
    genre_ids: [],
    media_type: card.mediaType,
  };
}

/** Long enough to decide on, short enough to fit beside the poster on a phone. */
export const PICK_OVERVIEW_LENGTH = 240;

export function shortOverview(overview: string): string {
  if (overview.length <= PICK_OVERVIEW_LENGTH) return overview;
  const cut = overview.slice(0, PICK_OVERVIEW_LENGTH);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), PICK_OVERVIEW_LENGTH - 40)).trimEnd()}…`;
}
