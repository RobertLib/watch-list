"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Blend, Heart, RotateCcw, Send, Undo2, Users, X } from "lucide-react";
import Link from "@/i18n/Link";
import { StarIcon } from "@/components/icons";
import { MediaGrid } from "@/components/MediaGrid";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { toast } from "@/components/Toast";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount, formatNumber, formatRating, type PluralForms } from "@/i18n/format";
import type { Locale } from "@/i18n/locale";
import {
  MAX_PICK_NAME_LENGTH,
  cardFromMediaItem,
  pickMatch,
  pickRoundHref,
  readPickState,
  sanitizePickName,
  shortOverview,
  type PickCard,
  type PickDeckKind,
  type PickRound,
} from "@/lib/pick-together";
import { absoluteLocalizedUrl } from "@/lib/routes";
import { shareText } from "@/lib/share-text";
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

const NAME_KEY = "pick-name";

function deckKind(round: PickRound): PickDeckKind {
  return round.deck[0]?.mediaType === "tv" ? "tv" : "movie";
}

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
      // Keyed by the link, so a second link opened in the same tab starts over.
      return <PickInvite key={params.toString()} round={state.round} />;
    case "result":
      return <PickLinkResult round={state.round} />;
    case "broken":
      return <BrokenLink />;
  }
}

function Header({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return (
    <header className="mx-auto mb-10 max-w-3xl animate-fade-up sm:mb-12">
      <p className="eyebrow mb-3 flex items-center gap-2">
        <Users className="size-4 text-accent" aria-hidden="true" />
        {eyebrow}
      </p>
      <h1 className="heading-display text-5xl text-fg sm:text-6xl">{title}</h1>
      {children && <div className="mt-4 text-lg leading-relaxed text-fg-muted">{children}</div>}
    </header>
  );
}

// ── The start: a deck, its cards, the link ──────────────────────────────────

function PickStart({ decks }: { decks: Record<PickDeckKind, PickCard[]> }) {
  const t = useT();
  const locale = useLocale();
  const [kind, setKind] = useState<PickDeckKind | null>(null);
  const [answers, setAnswers] = useState<boolean[] | null>(null);
  const cards = kind ? decks[kind] : [];

  const round: PickRound | null =
    kind && answers
      ? {
          deck: cards.map(({ id, mediaType }) => ({ id, mediaType })),
          first: answers,
          firstName: "",
          second: null,
          secondName: "",
        }
      : null;

  const restart = () => {
    setKind(null);
    setAnswers(null);
  };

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
                    onClick={() => setKind(deck)}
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
                t("You send the link – your answers stay hidden in it.", "Pošlete odkaz – vaše odpovědi v něm zůstanou skryté."),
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
          <Swiper cards={cards} onDone={setAnswers} onCancel={restart} />
        ) : (
          <SendLink round={round} stage="invite" onRestart={restart} />
        )}
      </div>
    </div>
  );
}

// ── The cards ───────────────────────────────────────────────────────────────

/** How far a card has to be dragged to count as an answer, in pixels. */
const SWIPE_DISTANCE = 90;

function Swiper({
  cards,
  onDone,
  onCancel,
}: {
  cards: PickCard[];
  onDone: (answers: boolean[]) => void;
  onCancel?: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [drag, setDrag] = useState(0);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const card = cards[answers.length];
  const upcoming = cards.slice(answers.length + 1, answers.length + 3);

  const answer = useCallback(
    (yes: boolean) => {
      setDrag(0);
      const next = [...answers, yes];
      if (next.length >= cards.length) onDone(next);
      else setAnswers(next);
    },
    [answers, cards.length, onDone],
  );
  const undo = useCallback(() => setAnswers((list) => list.slice(0, -1)), []);

  // → yes, ← no, Backspace takes the last one back – not while typing.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof Element && target.closest("input, textarea, select, [contenteditable='true']")) return;
      if (event.key === "ArrowRight") answer(true);
      else if (event.key === "ArrowLeft") answer(false);
      else if (event.key === "Backspace" && answers.length > 0) undo();
      else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [answer, undo, answers.length]);

  if (!card) return null;
  const year = card.releaseDate.slice(0, 4);

  return (
    <div>
      <div className="mb-4 flex items-baseline justify-between gap-4 text-sm">
        <p className="font-medium text-fg tabular">
          {formatNumber(answers.length + 1, locale)} / {formatNumber(cards.length, locale)}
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
          <h2 id="pick-card-title" className="heading-display mt-2 text-3xl text-fg sm:text-4xl">
            {card.title}
          </h2>
          {card.overview && (
            <p className="mt-3 line-clamp-5 leading-relaxed text-fg-muted">{shortOverview(card.overview)}</p>
          )}

          <div className="mt-auto grid grid-cols-2 gap-3 pt-6">
            <button type="button" onClick={() => answer(false)} className="btn btn-secondary">
              <X className="size-5" aria-hidden="true" />
              {t("No", "Nechci")}
            </button>
            <button type="button" onClick={() => answer(true)} className="btn btn-primary">
              <Heart className="size-5" aria-hidden="true" />
              {t("Want to watch", "Chci")}
            </button>
          </div>
          <div className="mt-2 flex justify-between">
            <button
              type="button"
              onClick={undo}
              disabled={answers.length === 0}
              className="btn btn-ghost btn-sm -ml-3"
            >
              <Undo2 className="size-4" aria-hidden="true" />
              {t("Back", "Zpět")}
            </button>
            {onCancel && (
              <button type="button" onClick={onCancel} className="btn btn-ghost btn-sm -mr-3">
                {t("Another deck", "Jiný balíček")}
              </button>
            )}
          </div>
        </div>

        <div className="hidden" aria-hidden="true">
          {upcoming.map(
            (next) =>
              next.posterPath && (
                <Image key={next.id} src={getImageUrl(next.posterPath, "w342")} alt="" width={1} height={1} loading="eager" />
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
}: {
  round: PickRound;
  stage: "invite" | "result";
  onRestart?: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [name, setName] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the browser's saved name, read after hydration
    setName(readName());
  }, []);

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
      <h2 id="pick-send" className="text-2xl font-semibold text-fg">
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

// ── The invitation ──────────────────────────────────────────────────────────

function useDeckItems(round: PickRound) {
  return useAsyncData(
    async (signal) => {
      const resolution = await getSharedListResolution(round.deck, signal);
      return new Map(resolution.items.map((item) => [mediaItemKey(item.id, item.media_type), item]));
    },
    [round.deck.map((ref) => mediaItemKey(ref.id, ref.mediaType)).join(".")],
  );
}

function PickInvite({ round }: { round: PickRound }) {
  const t = useT();
  const locale = useLocale();
  const { data: items, error, reload } = useDeckItems(round);
  const [second, setSecond] = useState<boolean[] | null>(null);
  const kind = deckKind(round);

  // The titles that resolved, in the deck's order. A title that has left TMDB
  // since the link was made cannot be shown, and counts as a no.
  const shown = useMemo(
    () =>
      items
        ? round.deck.flatMap((ref, index) => {
            const item = items.get(mediaItemKey(ref.id, ref.mediaType));
            return item ? [{ index, card: cardFromMediaItem(item) }] : [];
          })
        : [],
    [items, round.deck],
  );

  const finish = useCallback(
    (answers: boolean[]) => {
      const full = round.deck.map(() => false);
      shown.forEach(({ index }, position) => {
        full[index] = answers[position] ?? false;
      });
      setSecond(full);
      window.scrollTo({ top: 0 });
    },
    [round.deck, shown],
  );

  if (second && items) {
    const done = { ...round, second };
    return (
      <PickResultView round={done} items={items} viewer="second">
        <SendLink round={done} stage="result" />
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
      <div className="mx-auto max-w-3xl">
        {error ? (
          <LoadFailureNotice
            title={t("Could not load the cards", "Karty se nepodařilo načíst")}
            description={t(
              "TMDB did not answer. The link is fine – check your connection and try again.",
              "TMDB neodpovídá. Odkaz je v pořádku – zkontrolujte připojení a zkuste to znovu.",
            )}
            onRetry={reload}
          />
        ) : !items ? (
          <div className="panel skeleton h-96" aria-hidden="true" />
        ) : shown.length === 0 ? (
          <BrokenLink embedded />
        ) : (
          <Swiper cards={shown.map(({ card }) => card)} onDone={finish} />
        )}
      </div>
    </div>
  );
}

// ── The comparison ──────────────────────────────────────────────────────────

function PickLinkResult({ round }: { round: PickRound }) {
  const t = useT();
  const { data: items, error, reload } = useDeckItems(round);
  if (error) {
    return (
      <div className="page-container pb-16 pt-10 sm:pt-14">
        <LoadFailureNotice
          title={t("Could not load the titles", "Tituly se nepodařilo načíst")}
          description={t(
            "TMDB did not answer. The link is fine – check your connection and try again.",
            "TMDB neodpovídá. Odkaz je v pořádku – zkontrolujte připojení a zkuste to znovu.",
          )}
          onRetry={reload}
        />
      </div>
    );
  }
  if (!items) {
    return (
      <div className="page-container pb-16 pt-10 sm:pt-14" aria-hidden="true">
        <div className="skeleton mx-auto h-64 max-w-3xl rounded-[1.75rem]" />
      </div>
    );
  }
  return <PickResultView round={round} items={items} viewer={null} />;
}

function names(round: PickRound, viewer: "second" | null, locale: Locale): [string, string] {
  const say = (en: string, cs: string) => (locale === "cs" ? cs : en);
  if (viewer === "second") return [round.firstName || say("them", "druhá strana"), say("you", "vy")];
  return [round.firstName || say("the first pick", "první výběr"), round.secondName || say("the second pick", "druhý výběr")];
}

function PickResultView({
  round,
  items,
  viewer,
  children,
}: {
  round: PickRound;
  items: Map<string, MediaItem>;
  viewer: "second" | null;
  children?: React.ReactNode;
}) {
  const t = useT();
  const locale = useLocale();
  const second = round.second ?? [];
  const match = pickMatch(round.deck, round.first, second);
  const cards = (refs: typeof round.deck) =>
    refs.flatMap((ref) => {
      const item = items.get(mediaItemKey(ref.id, ref.mediaType));
      return item ? [item] : [];
    });
  const both = cards(match.both);
  const [firstName, secondName] = names(round, viewer, locale);
  const count = match.both.length;

  return (
    <div className="page-container pb-16 pt-10 sm:pt-14">
      <Header
        eyebrow={t("Pick together", "Výběr ve dvou")}
        title={
          count > 0
            ? t("You both want to watch", "Na tomhle se shodnete")
            : t("No match this time", "Tentokrát bez shody")
        }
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
            { id: "pick-first", label: firstName, titles: cards(match.onlyFirst) },
            { id: "pick-second", label: secondName, titles: cards(match.onlySecond) },
          ].map(
            ({ id, label, titles }) =>
              // A title that has left TMDB since is in the answers, not on the page.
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
          <Link href="/pick" prefetch={false} className="btn btn-secondary">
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
