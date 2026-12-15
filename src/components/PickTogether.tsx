"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Blend, Heart, RotateCcw, Send, Undo2, Users, X } from "lucide-react";
import Link from "@/i18n/Link";
import { StarIcon } from "@/components/icons";
import { MediaGrid } from "@/components/MediaGrid";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { toast } from "@/components/Toast";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount, formatNumber, formatRating, type PluralForms } from "@/i18n/format";
import type { Locale } from "@/i18n/locale";
import { focusCard, focusedControl, isCardShortcut } from "@/lib/card-keys";
import {
  MAX_PICK_NAME_LENGTH,
  cardFromMediaItem,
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
  type PickAnswer,
  type PickCard,
  type PickDeckKind,
  type PickProgress,
  type PickRound,
} from "@/lib/pick-together";
import { absoluteLocalizedUrl } from "@/lib/routes";
import { shareText } from "@/lib/share-text";
import { decodeSharedList, encodeSharedList, type SharedListRef } from "@/lib/shared-list";
import { getSharedListResolution } from "@/lib/shared-list-data";
import { getImageUrl } from "@/lib/tmdb-image";
import { cn, mediaItemKey } from "@/lib/utils";
import type { MediaItem } from "@/types/tmdb";

/**
 * Picking together – `/pick`. See `pick-together.ts` for how a round travels
 * in its link. The page is one of three things, by what the address carries:
 * the start (choose a deck, answer it, send the link), the invitation (answer
 * the deck someone sent), or the comparison of both.
 */

const NOUNS: Record<PickDeckKind, PluralForms> = {
  movie: { en: ["movie", "movies"], cs: ["film", "filmy", "filmů"] },
  tv: { en: ["show", "shows"], cs: ["seriál", "seriály", "seriálů"] },
};

/** "2 cards could not be loaded" – accusative in Czech, as the sentences need it. */
const CARDS: PluralForms = { en: ["card", "cards"], cs: ["kartu", "karty", "karet"] };
const TITLES: PluralForms = { en: ["title", "titles"], cs: ["titul", "tituly", "titulů"] };

const NAME_KEY = "pick-name";

const KINDS = ["movie", "tv"] as const;

function deckKind(round: PickRound): PickDeckKind {
  return round.deck[0]?.mediaType === "tv" ? "tv" : "movie";
}

function refKey(ref: SharedListRef): string {
  return mediaItemKey(ref.id, ref.mediaType);
}

// ── Rounds in progress ──────────────────────────────────────────────────────
//
// See `PickProgress`. Read through useSyncExternalStore, so the first render
// after a refresh is already the card the visitor was on; and the handlers
// change what the store holds that moment, not a render's copy of it, so two
// presses before a re-render build on each other.

const progressListeners = new Set<() => void>();
/** For a tab that refuses session storage: the round lasts this page load. */
const progressFallback = new Map<string, string | null>();

function readProgress(key: string): string | null {
  if (progressFallback.has(key)) return progressFallback.get(key) ?? null;
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeProgress(key: string, value: string | null) {
  try {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, value);
    progressFallback.delete(key);
  } catch {
    progressFallback.set(key, value);
  }
  for (const listener of progressListeners) listener();
}

function subscribeProgress(listener: () => void) {
  progressListeners.add(listener);
  return () => {
    progressListeners.delete(listener);
  };
}

const noProgress = () => null;

function useStoredProgress(key: string, length?: number): PickProgress | null {
  const raw = useSyncExternalStore(subscribeProgress, () => readProgress(key), noProgress);
  return useMemo(() => parsePickProgress(raw, length), [raw, length]);
}

/** Change the progress under `key` from what is stored now; what it was, and what it became. */
function updateProgress(
  key: string,
  change: (current: PickProgress | null) => PickProgress | null,
  length?: number,
): { before: PickProgress | null; after: PickProgress | null } {
  const before = parsePickProgress(readProgress(key), length);
  const after = change(before);
  if (after !== before) writeProgress(key, after && encodePickProgress(after));
  return { before, after };
}

const FIRST_KEY = pickProgressKey("first");
const NO_HISTORY: readonly PickAnswer[] = [];

export function PickTogether({ decks }: { decks: Record<PickDeckKind, PickCard[]> }) {
  return (
    <Suspense fallback={<PickStart decks={decks} />}>
      <PickRouter decks={decks} />
    </Suspense>
  );
}

function PickRouter({ decks }: { decks: Record<PickDeckKind, PickCard[]> }) {
  const params = useSearchParams();
  const state = useMemo(() => readPickState(params), [params]);
  const t = useT();
  useDocumentTitle(
    state.kind === "result"
      ? t("What you both want to watch", "Na čem jste se shodli")
      : state.kind === "invite"
        ? t("What should we watch?", "Na co se podíváme?")
        : null,
  );

  switch (state.kind) {
    case "start":
      return <PickStart decks={decks} />;
    case "invite":
    case "result":
      // Keyed by the invitation, so another link opened in the same tab starts
      // over – but not by the second answers: when they go into the address,
      // the page and the cards it loaded stay as they are.
      return (
        <PickRoundPage
          key={`${encodeSharedList(state.round.deck)}:${encodeAnswers(state.round.first)}`}
          round={state.round}
        />
      );
    case "broken":
      return <BrokenLink />;
  }
}

function Header({
  eyebrow,
  title,
  focus = false,
  children,
}: {
  eyebrow: string;
  title: string;
  /** Take the focus: the page just changed under the control that was pressed. */
  focus?: boolean;
  children?: React.ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) heading.current?.focus();
  }, [focus]);
  return (
    <header className="mx-auto mb-10 max-w-3xl animate-fade-up sm:mb-12">
      <p className="eyebrow mb-3 flex items-center gap-2">
        <Users className="size-4 text-accent" aria-hidden="true" />
        {eyebrow}
      </p>
      <h1 ref={heading} tabIndex={focus ? -1 : undefined} className="heading-display text-5xl text-fg outline-none sm:text-6xl">
        {title}
      </h1>
      {children && <div className="mt-4 text-lg leading-relaxed text-fg-muted">{children}</div>}
    </header>
  );
}

// ── The start: a deck, its cards, the link ──────────────────────────────────

function PickStart({ decks }: { decks: Record<PickDeckKind, PickCard[]> }) {
  const t = useT();
  const locale = useLocale();
  const encoded = useMemo(() => ({ movie: encodeSharedList(decks.movie), tv: encodeSharedList(decks.tv) }), [decks]);
  const stored = useStoredProgress(FIRST_KEY);
  // The deck the kept round was dealt from – if this build still deals it.
  const kind = stored
    ? (KINDS.find(
        (deck) =>
          decks[deck].length > 0 &&
          stored.deck === encoded[deck] &&
          stored.history.every(([index]) => index < decks[deck].length),
      ) ?? null)
    : null;
  const progress = kind ? stored : null;
  const dealt = useMemo(() => (kind ? decks[kind].map((card, index) => ({ index, card })) : []), [kind, decks]);
  // What was chosen or answered on this page, rather than brought back by a
  // refresh, hands the focus to what replaces it.
  const [justChose, setJustChose] = useState(false);
  const [justFinished, setJustFinished] = useState(false);

  const round: PickRound | null =
    kind && progress && (progress.done || progress.history.length >= dealt.length)
      ? {
          deck: decks[kind].map(({ id, mediaType }) => ({ id, mediaType })),
          first: pickAnswersFromHistory(progress.history, dealt.length),
          firstName: "",
          second: null,
          secondName: "",
        }
      : null;

  const choose = (deck: PickDeckKind) => {
    setJustChose(true);
    writeProgress(FIRST_KEY, encodePickProgress({ deck: encoded[deck], history: [], done: false }));
  };

  const restart = () => {
    setJustFinished(false);
    writeProgress(FIRST_KEY, null);
  };

  const answer = (index: number, yes: boolean) => {
    if (!kind) return;
    const length = decks[kind].length;
    const { before, after } = updateProgress(
      FIRST_KEY,
      (current) => {
        if (current?.deck !== encoded[kind]) return current;
        const next = withPickAnswer(current, index, yes);
        return next !== current && next.history.length >= length ? { ...next, done: true } : next;
      },
      length,
    );
    if (after?.done && !before?.done) setJustFinished(true);
  };

  const undo = () => updateProgress(FIRST_KEY, (current) => current && withoutLastPickAnswer(current));

  return (
    <div className="page-container pb-16 pt-10 sm:pt-14">
      <Header eyebrow={t("Pick together", "Výběr ve dvou")} title={t("What should we watch?", "Na co se podíváme?")}>
        {t(
          "Go through twenty movies or shows and say yes to the ones you would watch. Send the link to whoever you are watching with: they go through the same cards, and you both see what you both said yes to. No account, nothing stored – it all travels in the link.",
          "Projděte dvacet filmů nebo seriálů a řekněte „chci“ u těch, které byste viděli. Odkaz pošlete tomu, s kým se budete dívat: projde stejné karty a oba uvidíte, co jste chtěli oba. Bez registrace a nic se neukládá – všechno je v odkazu.",
        )}
      </Header>

      <div className="mx-auto max-w-3xl">
        {!kind ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {(["movie", "tv"] as const).map((deck) =>
                decks[deck].length > 0 ? (
                  <button
                    key={deck}
                    type="button"
                    onClick={() => choose(deck)}
                    className="panel group flex flex-col gap-5 p-5 text-left transition-colors hover:ring-accent/40 sm:p-6"
                  >
                    <span className="flex -space-x-6" aria-hidden="true">
                      {decks[deck].slice(0, 4).map((card, index) => (
                        <span
                          key={card.id}
                          className="relative aspect-2/3 w-16 overflow-hidden rounded-lg bg-surface-2 shadow-[var(--shadow-card)] ring-2 ring-bg"
                          style={{ zIndex: 4 - index }}
                        >
                          {card.posterPath && (
                            <Image src={getImageUrl(card.posterPath, "w154")} alt="" fill sizes="64px" className="object-cover" />
                          )}
                        </span>
                      ))}
                    </span>
                    <span>
                      <span className="flex items-center gap-2 text-xl font-semibold text-fg">
                        {deck === "movie" ? t("Movies", "Filmy") : t("TV shows", "Seriály")}
                        <ArrowRight
                          className="size-5 text-accent transition-transform duration-300 group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                      <span className="mt-1 block text-sm leading-relaxed text-fg-muted">
                        {t(
                          `${decks[deck].length} ${deck === "movie" ? "movies" : "shows"} popular on streaming in the US right now`,
                          `${formatCount(decks[deck].length, locale, NOUNS[deck])} populárních teď na streamovacích službách v Česku`,
                        )}
                      </span>
                    </span>
                  </button>
                ) : null,
              )}
            </div>

            <ol className="mt-10 grid gap-4 text-sm leading-relaxed text-fg-muted sm:grid-cols-3">
              {[
                t("You go through the cards: want to watch it, or not.", "Projdete karty: chcete to vidět, nebo ne."),
                t(
                  "You send the link. Your answers travel in it, and the page shows them only at the end.",
                  "Pošlete odkaz. Vaše odpovědi jsou v něm a stránka je ukáže až na konci.",
                ),
                t(
                  "They go through the same cards, and both of you see the matches.",
                  "Druhý projde stejné karty a oba uvidíte shody.",
                ),
              ].map((step, index) => (
                <li key={index} className="flex gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft font-semibold text-accent tabular">
                    {index + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>

            <p className="mt-10 text-sm text-fg-subtle">
              {t("Both of you have a watchlist already? ", "Máte už oba uložené seznamy? ")}
              <Link href="/match" prefetch={false} className="text-accent hover:underline">
                {t("Compare them instead", "Porovnejte je")}
              </Link>
            </p>
          </>
        ) : !round ? (
          <Swiper
            cards={dealt}
            history={progress?.history ?? NO_HISTORY}
            total={dealt.length}
            onAnswer={answer}
            onUndo={undo}
            onCancel={restart}
            focusFirst={justChose}
          />
        ) : (
          <SendLink round={round} stage="invite" onRestart={restart} focusHeading={justFinished} />
        )}
      </div>
    </div>
  );
}

// ── The cards ───────────────────────────────────────────────────────────────

/** How far a card has to be dragged to count as an answer, in pixels. */
const SWIPE_DISTANCE = 90;

/** A card as dealt, with its place in the deck – what its answer is filed under. */
interface DealtCard {
  index: number;
  card: PickCard;
}

/**
 * The cards, one at a time. The answers are the caller's (kept in the tab's
 * session, see `PickProgress`): this shows the first card in `cards` without
 * one, and says which card got which answer.
 */
function Swiper({
  cards,
  history,
  total,
  onAnswer,
  onUndo,
  onCancel,
  focusFirst = false,
}: {
  /** In the order they are dealt. */
  cards: readonly DealtCard[];
  history: readonly PickAnswer[];
  /** Cards in the round, counting any still to be loaded. */
  total: number;
  onAnswer: (index: number, yes: boolean) => void;
  onUndo: () => void;
  onCancel?: () => void;
  /** Focus the first card: it replaced the button that chose the deck. */
  focusFirst?: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const [drag, setDrag] = useState(0);
  // Whether there is a next card worth announcing: not the first, which the
  // page's own heading and the card's introduce.
  const [spoken, setSpoken] = useState(false);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  // The control to focus on the card an answer brings, see `focusCard`.
  const focusNext = useRef<string | null>(focusFirst ? "heading" : null);
  const left = useMemo(() => {
    const answered = new Set(history.map(([index]) => index));
    return cards.filter(({ index }) => !answered.has(index));
  }, [cards, history]);
  const current = left[0] ?? null;
  const upcoming = left.slice(1, 3);
  const position = cards.length - left.length + 1;

  const answer = useCallback(
    (yes: boolean): boolean => {
      if (!current) return false;
      focusNext.current = focusedControl(root.current);
      setSpoken(true);
      setDrag(0);
      onAnswer(current.index, yes);
      return true;
    },
    [current, onAnswer],
  );
  const undo = useCallback((): boolean => {
    if (history.length === 0) return false;
    focusNext.current = focusedControl(root.current);
    setSpoken(true);
    onUndo();
    return true;
  }, [history.length, onUndo]);

  // → yes, ← no, Backspace takes the last one back – while the page or the
  // card has focus, see `isCardShortcut`. A press that did nothing keeps its
  // default.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!isCardShortcut(event, root.current)) return;
      let taken = false;
      if (event.key === "ArrowRight") taken = answer(true);
      else if (event.key === "ArrowLeft") taken = answer(false);
      else if (event.key === "Backspace") taken = undo();
      if (taken) event.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [answer, undo]);

  const currentIndex = current?.index ?? null;
  useEffect(() => {
    const control = focusNext.current;
    if (!control) return;
    focusNext.current = null;
    focusCard(root.current, control);
  }, [currentIndex]);

  if (!current) return null;
  const { card } = current;
  const year = card.releaseDate.slice(0, 4);

  return (
    <div ref={root}>
      <p className="sr-only" aria-live="polite">
        {spoken &&
          t(
            `${card.title}, card ${formatNumber(position, locale)} of ${formatNumber(total, locale)}`,
            `${card.title}, karta ${formatNumber(position, locale)} z ${formatNumber(total, locale)}`,
          )}
      </p>
      <div className="mb-4 flex items-baseline justify-between gap-4 text-sm">
        <p className="font-medium text-fg tabular">
          {formatNumber(position, locale)} / {formatNumber(total, locale)}
        </p>
        <p className="hidden text-fg-subtle sm:block" aria-hidden="true">
          {t("Keys: → yes, ← no, Backspace back", "Klávesy: → chci, ← nechci, Backspace zpět")}
        </p>
      </div>

      <article
        key={`${card.mediaType}-${card.id}`}
        aria-labelledby="pick-card-title"
        className="panel flex animate-fade-up touch-pan-y select-none flex-col gap-5 p-5 shadow-[var(--shadow-card)] sm:flex-row sm:gap-7 sm:p-7"
        style={
          drag
            ? { transform: `translateX(${drag}px) rotate(${drag / 30}deg)`, transition: "none" }
            : { transition: "transform 200ms" }
        }
        onPointerDown={(event) => {
          if (event.pointerType === "mouse" || (event.target as Element).closest("button, a")) return;
          start.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
        }}
        onPointerMove={(event) => {
          const origin = start.current;
          if (!origin || origin.id !== event.pointerId) return;
          const dx = event.clientX - origin.x;
          // Mostly sideways, or it is the page being scrolled.
          if (Math.abs(dx) > Math.abs(event.clientY - origin.y)) setDrag(dx);
        }}
        onPointerUp={() => {
          start.current = null;
          if (drag >= SWIPE_DISTANCE) answer(true);
          else if (drag <= -SWIPE_DISTANCE) answer(false);
          else setDrag(0);
        }}
        onPointerCancel={() => {
          start.current = null;
          setDrag(0);
        }}
      >
        <div className="relative mx-auto aspect-2/3 w-40 shrink-0 overflow-hidden rounded-xl bg-surface-2 shadow-[var(--shadow-card)] sm:mx-0 sm:w-52">
          {card.posterPath && (
            <Image
              src={getImageUrl(card.posterPath, "w342")}
              alt={t(`Poster for ${card.title}`, `Plakát: ${card.title}`)}
              fill
              priority
              draggable={false}
              sizes="(min-width: 640px) 208px, 160px"
              className="object-cover"
            />
          )}
          {drag !== 0 && (
            <span
              className={cn(
                "absolute inset-x-3 top-3 rounded-lg px-2 py-1 text-center text-sm font-bold uppercase tracking-wide",
                drag > 0 ? "bg-accent text-accent-ink" : "bg-surface-2 text-fg",
              )}
              style={{ opacity: Math.min(Math.abs(drag) / SWIPE_DISTANCE, 1) }}
              aria-hidden="true"
            >
              {drag > 0 ? t("Yes", "Chci") : t("No", "Nechci")}
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <p className="eyebrow flex flex-wrap items-center gap-x-2">
            {card.mediaType === "movie" ? t("Movie", "Film") : t("TV series", "Seriál")}
            {year && <span>· {year}</span>}
            {card.voteAverage > 0 && (
              <span className="inline-flex items-center gap-1 normal-case">
                · <StarIcon className="size-3.5 fill-accent text-accent" aria-hidden="true" />
                <span className="tabular">{formatRating(card.voteAverage, locale)}</span>
              </span>
            )}
          </p>
          <h2
            id="pick-card-title"
            tabIndex={-1}
            data-focus-heading
            className="heading-display mt-2 text-3xl text-fg outline-none sm:text-4xl"
          >
            {card.title}
          </h2>
          {card.overview && (
            <p className="mt-3 line-clamp-5 leading-relaxed text-fg-muted">{shortOverview(card.overview)}</p>
          )}

          <div className="mt-auto grid grid-cols-2 gap-3 pt-6">
            <button type="button" data-control="no" onClick={() => answer(false)} className="btn btn-secondary">
              <X className="size-5" aria-hidden="true" />
              {t("No", "Nechci")}
            </button>
            <button type="button" data-control="yes" onClick={() => answer(true)} className="btn btn-primary">
              <Heart className="size-5" aria-hidden="true" />
              {t("Want to watch", "Chci")}
            </button>
          </div>
          <div className="mt-2 flex justify-between">
            <button
              type="button"
              data-control="undo"
              onClick={undo}
              disabled={history.length === 0}
              className="btn btn-ghost btn-sm -ml-3"
            >
              <Undo2 className="size-4" aria-hidden="true" />
              {t("Back", "Zpět")}
            </button>
            {onCancel && (
              <button type="button" data-control="cancel" onClick={onCancel} className="btn btn-ghost btn-sm -mr-3">
                {t("Another deck", "Jiný balíček")}
              </button>
            )}
          </div>
        </div>

        <div className="hidden" aria-hidden="true">
          {upcoming.map(
            ({ index, card: next }) =>
              next.posterPath && (
                <Image key={index} src={getImageUrl(next.posterPath, "w342")} alt="" width={1} height={1} loading="eager" />
              ),
          )}
        </div>
      </article>
    </div>
  );
}

// ── The link ────────────────────────────────────────────────────────────────

function readName(): string {
  try {
    return sanitizePickName(localStorage.getItem(NAME_KEY) ?? "");
  } catch {
    return "";
  }
}

function SendLink({
  round,
  stage,
  onRestart,
  focusHeading = false,
}: {
  round: PickRound;
  stage: "invite" | "result";
  onRestart?: () => void;
  /** Take the focus: it replaced the card whose answer finished the round. */
  focusHeading?: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const [name, setName] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the browser's saved name, read after hydration
    setName(readName());
  }, []);
  useEffect(() => {
    if (focusHeading) heading.current?.focus();
  }, [focusHeading]);

  const signed = sanitizePickName(name);
  const signedRound: PickRound =
    stage === "invite" ? { ...round, firstName: signed } : { ...round, secondName: signed };
  const url = absoluteLocalizedUrl(pickRoundHref(signedRound), locale);
  const kind = deckKind(round);
  const total = round.deck.length;
  const yes = (stage === "invite" ? round.first : round.second ?? []).filter(Boolean).length;

  async function send() {
    try {
      if (signed) localStorage.setItem(NAME_KEY, signed);
    } catch {
      // Not saved for next time; the link is signed all the same.
    }
    const text =
      stage === "invite"
        ? t(
            `What should we watch? Go through these ${total} ${kind === "movie" ? "movies" : "shows"} and we'll see which ones we both want: ${url}`,
            `Na co se podíváme? Projdi ${formatCount(total, locale, NOUNS[kind])} a uvidíme, na čem se shodneme: ${url}`,
          )
        : t(`Here's what we both want to watch: ${url}`, `Tady je, na čem jsme se shodli: ${url}`);
    const outcome = await shareText(text);
    if (outcome === "copied") toast.showToast(t("Link copied", "Odkaz je ve schránce"), "success");
    else if (outcome === "failed")
      toast.showToast(t("Could not copy the link – copy it from the box below.", "Odkaz se nepodařilo zkopírovat – zkopírujte ho z pole níž."), "error");
  }

  return (
    <section aria-labelledby="pick-send" className="panel p-6 sm:p-8">
      <h2 ref={heading} id="pick-send" tabIndex={-1} className="text-2xl font-semibold text-fg outline-none">
        {stage === "invite" ? t("Now send the link", "Teď pošlete odkaz") : t("Send the result back", "Pošlete výsledek zpět")}
      </h2>
      <p className="mt-2 leading-relaxed text-fg-muted">
        {stage === "invite"
          ? t(
              `You want to watch ${yes} of the ${total}. Send the link to whoever you are watching with: they go through the same cards and see your answers only at the end, with the matches.`,
              `Chcete vidět ${formatNumber(yes, locale)} z ${formatNumber(total, locale)}. Odkaz pošlete tomu, s kým se budete dívat: projde stejné karty a vaše odpovědi uvidí až na konci, spolu se shodami.`,
            )
          : round.firstName
            ? t(`So that ${round.firstName} sees the matches too.`, `Ať shody vidí i ${round.firstName}.`)
            : t("So that they see the matches too.", "Ať shody vidí i druhá strana.")}
      </p>

      <label className="mt-6 block text-sm font-medium text-fg" htmlFor="pick-name">
        {t("Sign it (optional)", "Podpis (nepovinný)")}
      </label>
      <input
        id="pick-name"
        type="text"
        value={name}
        maxLength={MAX_PICK_NAME_LENGTH}
        onChange={(event) => setName(event.target.value)}
        placeholder={t("Your name", "Vaše jméno")}
        autoComplete="given-name"
        className="field mt-2 sm:max-w-xs"
      />

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <button type="button" onClick={send} className="btn btn-primary">
          <Send className="size-[18px]" aria-hidden="true" />
          {stage === "invite" ? t("Send the link", "Poslat odkaz") : t("Send the result", "Poslat výsledek")}
        </button>
        {onRestart && (
          <button type="button" onClick={onRestart} className="btn btn-ghost">
            <RotateCcw className="size-4" aria-hidden="true" />
            {t("Start over", "Začít znovu")}
          </button>
        )}
      </div>

      <label className="mt-6 block text-xs text-fg-subtle" htmlFor="pick-url">
        {t("Or copy it yourself", "Nebo ho zkopírujte sami")}
      </label>
      <input
        id="pick-url"
        type="text"
        readOnly
        value={url}
        onFocus={(event) => event.currentTarget.select()}
        className="field mt-1 font-mono text-xs"
      />
    </section>
  );
}

// ── The invitation and the comparison ───────────────────────────────────────

interface DeckLoad {
  items: Map<string, MediaItem>;
  /** Deck positions in the order their cards are dealt: the first load's, then each retry's. */
  order: number[];
  /**
   * Positions TMDB did not answer for this time – a timeout, a refusal. Not the
   * titles it no longer has: those are simply missing, and count as a no.
   */
  failed: number[];
}

/**
 * The deck's titles, and which of them could not be loaded. A retry asks only
 * for those, and what it brings is dealt after the rest – so answers already
 * given keep their cards.
 */
function useDeckItems(deckKey: string) {
  const deck = useMemo(() => decodeSharedList(deckKey), [deckKey]);
  const [request, setRequest] = useState(() => deck.map((_, index) => index));
  const [load, setLoad] = useState<DeckLoad | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    getSharedListResolution(
      request.map((index) => deck[index]),
      controller.signal,
    ).then(
      (resolution) => {
        if (controller.signal.aborted) return;
        const found = new Map(resolution.items.map((item) => [mediaItemKey(item.id, item.media_type), item]));
        const failed = new Set(resolution.failedRefs.map(refKey));
        setLoad((previous) => {
          const items = new Map(previous?.items);
          const order = [...(previous?.order ?? [])];
          const stillFailed: number[] = [];
          for (const index of request) {
            const key = refKey(deck[index]);
            if (items.has(key)) continue;
            const item = found.get(key);
            if (item) {
              items.set(key, item);
              order.push(index);
            } else if (failed.has(key)) {
              stillFailed.push(index);
            }
          }
          return { items, order, failed: stillFailed };
        });
        setError(null);
        setLoading(false);
      },
      (reason: unknown) => {
        if (controller.signal.aborted) return;
        console.error("Failed to load the cards to pick from:", reason);
        setError(reason);
        setLoading(false);
      },
    );
    return () => controller.abort();
  }, [deck, request]);

  const retry = useCallback(() => {
    setError(null);
    setLoading(true);
    setRequest(load && load.failed.length > 0 ? [...load.failed] : deck.map((_, index) => index));
  }, [load, deck]);

  return { load, error, loading, retry };
}

/**
 * A round from its link: the invitation to answer, then the comparison – or
 * the comparison straight away, for a link that carries both answer sheets.
 */
function PickRoundPage({ round }: { round: PickRound }) {
  const t = useT();
  const locale = useLocale();
  const deckKey = encodeSharedList(round.deck);
  const length = round.deck.length;
  const key = pickProgressKey("second", deckKey, encodeAnswers(round.first));
  const stored = useStoredProgress(key, length);
  const progress = stored?.deck === deckKey ? stored : null;
  const { load, error, loading, retry } = useDeckItems(deckKey);
  // Answered on this page rather than brought back by a refresh: then what
  // replaces the card takes the focus.
  const [interacted, setInteracted] = useState(false);
  const kind = deckKind(round);

  // This tab's own answers to the invitation, once given to the end. The
  // comparison is this tab's when the address carries those same answers –
  // just finished, or refreshed since – and then it offers to send them back.
  const mine = progress?.done ? pickAnswersFromHistory(progress.history, length) : null;
  const second = round.second ?? mine;
  const viewer = mine && (!round.second || encodeAnswers(round.second) === encodeAnswers(mine)) ? "second" : null;

  const cards = useMemo(
    () =>
      load
        ? load.order.flatMap((index) => {
            const item = load.items.get(refKey(round.deck[index]));
            return item ? [{ index, card: cardFromMediaItem(item) }] : [];
          })
        : [],
    [load, round.deck],
  );
  const history = progress?.history ?? NO_HISTORY;
  const held = load?.failed ?? [];
  const left = cards.filter(({ index }) => !history.some(([answered]) => answered === index));

  const blank = (): PickProgress => ({ deck: deckKey, history: [], done: false });

  const finish = (done: PickProgress) => {
    const href = pickRoundHref({ ...round, second: pickAnswersFromHistory(done.history, length), secondName: "" });
    // The address now says what the page shows: a refresh brings back the
    // comparison rather than the first card. Replaced, not pushed – Back
    // should not lead into a round already answered.
    window.history.replaceState(null, "", `${window.location.pathname}${href.slice(href.indexOf("?"))}`);
    window.scrollTo({ top: 0 });
  };

  const answer = (index: number, yes: boolean) => {
    setInteracted(true);
    const { before, after } = updateProgress(
      key,
      (current) => {
        const base = current?.deck === deckKey ? current : blank();
        const next = withPickAnswer(base, index, yes);
        if (next === base) return current;
        // The last card answered ends the round – unless some are still to
        // be loaded: an answer nobody gave is not a no.
        const complete = held.length === 0 && cards.every((dealt) => next.history.some(([answered]) => answered === dealt.index));
        return complete ? { ...next, done: true } : next;
      },
      length,
    );
    if (after?.done && !before?.done) finish(after);
  };

  /** The round ended by the visitor, with cards that never loaded counted as a no – said so on the button. */
  const finishNow = () => {
    setInteracted(true);
    const { before, after } = updateProgress(
      key,
      (current) => {
        const base = current?.deck === deckKey ? current : blank();
        return base.done ? base : { ...base, done: true };
      },
      length,
    );
    if (after?.done && !before?.done) finish(after);
  };

  const undo = () => {
    setInteracted(true);
    updateProgress(key, (current) => current && withoutLastPickAnswer(current), length);
  };

  if (second) {
    if (!load) {
      return (
        <div className="page-container pb-16 pt-10 sm:pt-14" aria-hidden={error ? undefined : true}>
          {error ? (
            <LoadFailureNotice
              title={t("Could not load the titles", "Tituly se nepodařilo načíst")}
              description={t(
                "TMDB did not answer. The link is fine – check your connection and try again.",
                "TMDB neodpovídá. Odkaz je v pořádku – zkontrolujte připojení a zkuste to znovu.",
              )}
              onRetry={retry}
            />
          ) : (
            <div className="skeleton mx-auto h-64 max-w-3xl rounded-[1.75rem]" />
          )}
        </div>
      );
    }
    const compared = { ...round, second };
    return (
      <PickResultView
        round={compared}
        load={load}
        retrying={loading}
        onRetry={retry}
        viewer={viewer}
        focusHeading={interacted}
      >
        {viewer === "second" && <SendLink round={compared} stage="result" />}
      </PickResultView>
    );
  }

  return (
    <div className="page-container pb-16 pt-10 sm:pt-14">
      <Header
        eyebrow={
          round.firstName
            ? t(`An invitation from ${round.firstName}`, `Pozvánka od: ${round.firstName}`)
            : t("An invitation", "Pozvánka")
        }
        title={t("What should we watch?", "Na co se podíváme?")}
      >
        {t(
          `Go through the same ${round.deck.length} ${kind === "movie" ? "movies" : "shows"} and say yes to the ones you would watch. You see the other answers at the end.`,
          `Projděte stejných ${formatCount(round.deck.length, locale, NOUNS[kind])} a řekněte „chci“ u těch, které byste viděli. Odpovědi druhé strany uvidíte až na konci.`,
        )}
      </Header>
      <div className="mx-auto max-w-3xl space-y-4">
        {!load ? (
          error ? (
            <LoadFailureNotice
              title={t("Could not load the cards", "Karty se nepodařilo načíst")}
              description={t(
                "TMDB did not answer. The link is fine – check your connection and try again.",
                "TMDB neodpovídá. Odkaz je v pořádku – zkontrolujte připojení a zkuste to znovu.",
              )}
              onRetry={retry}
            />
          ) : (
            <div className="panel skeleton h-96" aria-hidden="true" />
          )
        ) : cards.length === 0 && held.length === 0 ? (
          <BrokenLink embedded />
        ) : left.length > 0 ? (
          <>
            {held.length > 0 && <HeldCards count={held.length} retrying={loading} onRetry={retry} />}
            <Swiper cards={cards} history={history} total={cards.length + held.length} onAnswer={answer} onUndo={undo} />
          </>
        ) : (
          <RoundEnd
            held={held.length}
            retrying={loading}
            focus={interacted}
            onRetry={retry}
            onFinish={finishNow}
            onUndo={history.length > 0 ? undo : undefined}
          />
        )}
      </div>
    </div>
  );
}

/** Above the cards, while some of them could not be loaded: they come last. */
function HeldCards({ count, retrying, onRetry }: { count: number; retrying: boolean; onRetry: () => void }) {
  const t = useT();
  const locale = useLocale();
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl bg-surface-2 px-4 py-3 text-sm text-fg-muted">
      <p>
        {t(
          `${formatCount(count, locale, CARDS)} could not be loaded yet – they come last.`,
          `${formatCount(count, locale, CARDS)} se zatím nepodařilo načíst – přijdou na řadu na konci.`,
        )}
      </p>
      <button type="button" onClick={onRetry} disabled={retrying} className="btn btn-ghost btn-sm">
        <RotateCcw className="size-4" aria-hidden="true" />
        {retrying ? t("Loading…", "Načítám…") : t("Try again", "Zkusit znovu")}
      </button>
    </div>
  );
}

/**
 * Every card that loaded is answered. With cards still missing, the round
 * waits for them – a card the visitor never saw is not their no – unless they
 * choose to finish without them, which the button says counts them as a no.
 */
function RoundEnd({
  held,
  retrying,
  focus,
  onRetry,
  onFinish,
  onUndo,
}: {
  held: number;
  retrying: boolean;
  focus: boolean;
  onRetry: () => void;
  onFinish: () => void;
  onUndo?: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) heading.current?.focus();
  }, [focus]);

  return (
    <section aria-labelledby="pick-round-end" className="panel p-6 text-center sm:p-8">
      <h2 ref={heading} id="pick-round-end" tabIndex={-1} className="text-xl font-semibold text-fg outline-none">
        {held > 0 ? t("Nearly done", "Skoro hotovo") : t("That was every card", "To byly všechny karty")}
      </h2>
      {held > 0 && (
        <p className="mt-2 text-fg-muted">
          {t(
            `${formatCount(held, locale, CARDS)} could not be loaded. Try again, or see the result without them – then they count as a no.`,
            `${formatCount(held, locale, CARDS)} se nepodařilo načíst. Zkuste to znovu, nebo se podívejte na výsledek bez nich – pak se počítají jako „nechci“.`,
          )}
        </p>
      )}
      <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
        {held > 0 && (
          <button type="button" onClick={onRetry} disabled={retrying} className="btn btn-primary">
            <RotateCcw className="size-4" aria-hidden="true" />
            {retrying ? t("Loading…", "Načítám…") : t("Try again", "Zkusit znovu")}
          </button>
        )}
        <button type="button" onClick={onFinish} className={cn("btn", held > 0 ? "btn-secondary" : "btn-primary")}>
          {held > 0 ? t("See the result without them", "Výsledek bez nich") : t("See the result", "Zobrazit výsledek")}
        </button>
        {onUndo && (
          <button type="button" onClick={onUndo} className="btn btn-ghost">
            <Undo2 className="size-4" aria-hidden="true" />
            {t("Back", "Zpět")}
          </button>
        )}
      </div>
    </section>
  );
}

function names(round: PickRound, viewer: "second" | null, locale: Locale): [string, string] {
  const say = (en: string, cs: string) => (locale === "cs" ? cs : en);
  if (viewer === "second") return [round.firstName || say("them", "druhá strana"), say("you", "vy")];
  return [round.firstName || say("the first pick", "první výběr"), round.secondName || say("the second pick", "druhý výběr")];
}

function PickResultView({
  round,
  load,
  retrying,
  onRetry,
  viewer,
  focusHeading = false,
  children,
}: {
  round: PickRound;
  load: DeckLoad;
  retrying: boolean;
  onRetry: () => void;
  viewer: "second" | null;
  focusHeading?: boolean;
  children?: React.ReactNode;
}) {
  const t = useT();
  const locale = useLocale();
  const second = round.second ?? [];
  const match = pickMatch(round.deck, round.first, second);
  const failed = new Set(load.failed.map((index) => refKey(round.deck[index])));
  const listed = (refs: SharedListRef[]) =>
    refs.flatMap((ref) => {
      const item = load.items.get(refKey(ref));
      return item ? [item] : [];
    });
  const missing = (refs: SharedListRef[]) => refs.filter((ref) => failed.has(refKey(ref))).length;
  const both = listed(match.both);
  const bothMissing = missing(match.both);
  // What is counted is what is listed, plus what is said to be missing: a
  // title TMDB no longer has is neither.
  const count = both.length + bothMissing;
  const allMissing = bothMissing + missing(match.onlyFirst) + missing(match.onlySecond);
  const [firstName, secondName] = names(round, viewer, locale);

  return (
    <div className="page-container pb-16 pt-10 sm:pt-14">
      <Header
        eyebrow={t("Pick together", "Výběr ve dvou")}
        title={count > 0 ? t("You both want to watch", "Na tomhle se shodnete") : t("No match this time", "Tentokrát bez shody")}
        focus={focusHeading}
      >
        {count > 0
          ? t(
              `You agreed on ${count} of ${round.deck.length}.`,
              `Shoda u ${formatNumber(count, locale)} z ${formatNumber(round.deck.length, locale)}.`,
            )
          : t(
              "Nothing got a yes from both of you. Try the other deck, or look at what each of you wanted below.",
              "Nic nedostalo „chci“ od obou. Zkuste druhý balíček, nebo se podívejte níž, co chtěl každý z vás.",
            )}
      </Header>

      <div className="mx-auto max-w-5xl space-y-10">
        {allMissing > 0 && (
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl bg-surface-2 px-4 py-3 text-sm text-fg-muted">
            <p>
              {bothMissing > 0
                ? t(
                    `${formatCount(bothMissing, locale, TITLES)} you both want could not be loaded.`,
                    `${formatCount(bothMissing, locale, TITLES)}, které chcete oba, se nepodařilo načíst.`,
                  )
                : t(
                    `${formatCount(allMissing, locale, TITLES)} could not be loaded.`,
                    `${formatCount(allMissing, locale, TITLES)} se nepodařilo načíst.`,
                  )}
            </p>
            <button type="button" onClick={onRetry} disabled={retrying} className="btn btn-ghost btn-sm">
              <RotateCcw className="size-4" aria-hidden="true" />
              {retrying ? t("Loading…", "Načítám…") : t("Try again", "Zkusit znovu")}
            </button>
          </div>
        )}

        {both.length > 0 && (
          <section
            aria-labelledby="pick-both"
            className="rounded-[1.75rem] bg-accent/[0.05] p-5 ring-1 ring-inset ring-accent/25 sm:p-8"
          >
            <div className="mb-5 flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-ink">
                <Blend className="size-5" aria-hidden="true" />
              </span>
              <h2 id="pick-both" className="section-title">
                {t("Both of you", "Chcete oba")}
              </h2>
            </div>
            <MediaGrid items={both} size="medium" />
          </section>
        )}

        {children}

        <div className="grid items-start gap-6 lg:grid-cols-2">
          {[
            { id: "pick-first", label: firstName, titles: listed(match.onlyFirst) },
            { id: "pick-second", label: secondName, titles: listed(match.onlySecond) },
          ].map(
            ({ id, label, titles }) =>
              titles.length > 0 && (
                <section key={id} aria-labelledby={id} className="panel p-5 sm:p-7">
                  <h2 id={id} className="mb-5 text-lg font-semibold text-fg">
                    {t(`Only ${label}`, `Jen ${label}`)}
                  </h2>
                  <MediaGrid items={titles} size="small" />
                </section>
              ),
          )}
        </div>

        <div className="flex justify-center">
          {/* A new round of one's own, not the start this tab last kept. */}
          <Link href="/pick" prefetch={false} onClick={() => writeProgress(FIRST_KEY, null)} className="btn btn-secondary">
            <RotateCcw className="size-4" aria-hidden="true" />
            {t("Another round", "Další kolo")}
          </Link>
        </div>
      </div>
    </div>
  );
}

function BrokenLink({ embedded = false }: { embedded?: boolean }) {
  const t = useT();
  const notice = (
    <div className="panel mx-auto max-w-2xl p-8 text-center">
      <h2 className="text-xl font-semibold text-fg">
        {t("This link is not complete", "Tenhle odkaz není celý")}
      </h2>
      <p className="mt-2 text-fg-muted">
        {t(
          "Part of it got lost on the way. Ask for the link again, or start a round of your own.",
          "Jeho část se cestou ztratila. Požádejte o odkaz znovu, nebo začněte vlastní kolo.",
        )}
      </p>
      <Link href="/pick" prefetch={false} className="btn btn-primary mt-6">
        {t("Start a round", "Začít kolo")}
        <ArrowRight className="size-[18px]" aria-hidden="true" />
      </Link>
    </div>
  );
  return embedded ? notice : <div className="page-container pb-16 pt-10 sm:pt-14">{notice}</div>;
}
