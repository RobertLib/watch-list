"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { ArrowRight, Bookmark, Check, Undo2 } from "lucide-react";
import Link from "@/i18n/Link";
import { RecommendedForYou } from "@/components/RecommendedForYou";
import { toast } from "@/components/Toast";
import { useWatched } from "@/contexts/WatchedContext";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { useHydrated } from "@/hooks/useHydrated";
import { useProfileGuard } from "@/hooks/useProfileGuard";
import { useRatings } from "@/hooks/useRatings";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatNumber } from "@/i18n/format";
import { focusCard, focusedControl, isCardShortcut } from "@/lib/card-keys";
import { storageRefusedMessage } from "@/lib/media-list";
import {
  QUICK_RATE_GOAL,
  QUICK_RATE_SCORES,
  parseQuickRateAnswers,
  quickRateKey,
  quickRateRef,
  quickRateSaid,
  starterMediaItem,
  type QuickRateAnswer,
  type QuickRateTitle,
} from "@/lib/quick-rate";
import { undoQuickQueue, undoQuickRating } from "@/lib/quick-rate-actions";
import { getImageUrl } from "@/lib/tmdb-image";
import { rateTitleAndMarkWatched } from "@/lib/watched-actions";
import { cn } from "@/lib/utils";

/**
 * The cards of `/rate`, one at a time: four answers for a title someone has
 * seen, "haven't seen it", "want to watch", and a way back. A score is saved
 * the way the title's own page saves one – rated, marked watched – so the
 * answers are the visitor's real lists, not a quiz's: they show on the
 * watchlist, under "What I rated", and in the recommendations, which appear
 * under the cards once there are enough of them.
 *
 * Titles already on a list or rated are never dealt. The answers – Back's
 * list, the progress, and "haven't seen it" – are kept per profile for the
 * tab's session: a reload keeps them, and "haven't seen it" is not an opinion
 * worth storing for good, since tomorrow the visitor may have seen it.
 */

const ANSWERS_KEY = "quick-rate-answers";

function readAnswers(profileId: string): QuickRateAnswer[] {
  try {
    return parseQuickRateAnswers(sessionStorage.getItem(`${ANSWERS_KEY}:${profileId}`));
  } catch {
    return [];
  }
}

function writeAnswers(profileId: string, answers: readonly QuickRateAnswer[]) {
  try {
    sessionStorage.setItem(`${ANSWERS_KEY}:${profileId}`, JSON.stringify(answers));
  } catch {
    // A tab that refuses session storage starts the count and Back over on reload.
  }
}

/** The answers, and the profile that gave them. */
interface Answers {
  owner: string;
  list: readonly QuickRateAnswer[];
}

const NO_ANSWERS: readonly QuickRateAnswer[] = [];

export function QuickRate({ pool }: { pool: QuickRateTitle[] }) {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const { watchlist, isLoading: watchlistLoading, addItem, profileId: watchlistOwner, refreshWatchlist } =
    useWatchlist();
  const { watched, isLoading: watchedLoading, profileId: watchedOwner, refreshWatched } = useWatched();
  const { ratings, profileId } = useRatings();
  const { checkProfile } = useProfileGuard();
  const [stored, setStored] = useState<Answers | null>(null);
  // What the handlers read. State reaches them only with the next render, and a
  // second key press can come first: Back read from the render would take one
  // answer back twice, or – right after a score – the answer before it.
  const answersRef = useRef<Answers | null>(null);
  const [busy, setBusy] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const busyRef = useRef(false);
  const deckRef = useRef<HTMLDivElement>(null);
  // The control to focus on the card an answer brings, see `focusCard`.
  const focusNext = useRef<string | null>(null);

  // Each profile has its own answers, read once the page is hydrated. A profile
  // switched in another tab brings its own – usually none – so Back can never
  // replay one profile's answers against another's scores.
  useEffect(() => {
    if (!hydrated || answersRef.current?.owner === profileId) return;
    const next = { owner: profileId, list: readAnswers(profileId) };
    answersRef.current = next;
    setStored(next);
  }, [hydrated, profileId]);

  const answers = stored?.owner === profileId ? stored.list : NO_ANSWERS;

  const ready =
    hydrated &&
    !watchlistLoading &&
    !watchedLoading &&
    watchlistOwner === profileId &&
    watchedOwner === profileId &&
    stored?.owner === profileId;

  const skippedKeys = useMemo(
    () => new Set(answers.filter((answer) => answer.kind === "skipped").map((answer) => quickRateKey(answer.ref))),
    [answers],
  );

  const known = useMemo(() => {
    const keys = new Set<string>(Object.keys(ratings));
    for (const item of watchlist) keys.add(quickRateKey(item));
    for (const item of watched) keys.add(quickRateKey(item));
    return keys;
  }, [ratings, watchlist, watched]);

  // Before the lists are read, the deck is the server's: the same first card
  // the HTML has, with its buttons waiting.
  const deck = useMemo(
    () =>
      ready
        ? pool.filter((title) => !known.has(quickRateKey(title)) && !skippedKeys.has(quickRateKey(title)))
        : pool,
    [ready, pool, known, skippedKeys],
  );
  const current = deck[0] ?? null;
  const upcoming = deck.slice(1, 3);
  const said = quickRateSaid(answers);
  const done = said >= QUICK_RATE_GOAL;

  /**
   * Change the answers of `owner` – unless the profile changed while an action
   * was out, in which case they are no longer the ones on screen to change.
   */
  const commit = useCallback(
    (owner: string, change: (list: readonly QuickRateAnswer[]) => readonly QuickRateAnswer[]) => {
      const latest = answersRef.current;
      if (latest?.owner !== owner) return;
      const next = { owner, list: change(latest.list) };
      answersRef.current = next;
      writeAnswers(owner, next.list);
      setStored(next);
    },
    [],
  );

  // A press handled by a render that has not caught up with the last answer
  // yet still has that answer's title as its card, and would answer it again.
  const isAnswered = useCallback(
    (title: QuickRateTitle) =>
      answersRef.current?.list.some((answer) => quickRateKey(answer.ref) === quickRateKey(title)) ?? false,
    [],
  );

  /** Start a storage action; whether the press did anything, for the keys. */
  const run = useCallback(
    (action: (owner: string) => Promise<boolean>): boolean => {
      if (busyRef.current || !ready) return false;
      // Not this profile's page any more: the guard's toast says so.
      if (!checkProfile(profileId)) return true;
      const owner = profileId;
      focusNext.current = focusedControl(deckRef.current);
      busyRef.current = true;
      setBusy(true);
      void (async () => {
        try {
          if (!(await action(owner))) toast.showToast(storageRefusedMessage(locale), "error");
        } finally {
          refreshWatched();
          refreshWatchlist();
          // Released only now that the answers are written, so a press that
          // comes before the next render already finds them as they are.
          busyRef.current = false;
          setBusy(false);
        }
      })();
      return true;
    },
    [ready, checkProfile, profileId, locale, refreshWatched, refreshWatchlist],
  );

  const rate = useCallback(
    (value: number, label: string): boolean => {
      const title = current;
      if (!title || isAnswered(title)) return false;
      return run(async (owner) => {
        const result = await rateTitleAndMarkWatched(owner, starterMediaItem(title), value);
        if (result.status !== "ok" && result.status !== "watchlist-failed") return false;
        commit(owner, (list) => [
          ...list,
          { kind: "rated", ref: quickRateRef(title), value, wasWatched: result.wasWatched },
        ]);
        setAnnouncement(`${title.title}: ${label}`);
        return true;
      });
    },
    [current, isAnswered, run, commit],
  );

  const queue = useCallback((): boolean => {
    const title = current;
    if (!title || isAnswered(title)) return false;
    return run(async (owner) => {
      const result = await addItem(starterMediaItem(title));
      if (result === "failed") return false;
      // Already on the watchlist – saved in another tab meanwhile – is not
      // this answer's to take back, so Back does not get it.
      if (result === "ok") commit(owner, (list) => [...list, { kind: "queued", ref: quickRateRef(title) }]);
      setAnnouncement(t(`${title.title}: added to your watchlist`, `${title.title}: přidáno do seznamu`));
      return true;
    });
  }, [current, isAnswered, run, addItem, commit, t]);

  const skip = useCallback((): boolean => {
    const title = current;
    if (!title || !ready || busyRef.current || isAnswered(title)) return false;
    focusNext.current = focusedControl(deckRef.current);
    commit(profileId, (list) => [...list, { kind: "skipped", ref: quickRateRef(title) }]);
    setAnnouncement(t(`${title.title}: skipped`, `${title.title}: přeskočeno`));
    return true;
  }, [current, ready, isAnswered, commit, profileId, t]);

  const undo = useCallback((): boolean => {
    if (busyRef.current || !ready) return false;
    const latest = answersRef.current;
    const last = latest?.owner === profileId ? latest.list.at(-1) : undefined;
    if (!last) return false;
    const back = t(`Back to ${last.ref.title}`, `Zpět: ${last.ref.title}`);
    // Exactly this answer, popped once, however many presses arrive.
    const drop = (owner: string) => commit(owner, (list) => (list.at(-1) === last ? list.slice(0, -1) : list));
    if (last.kind === "skipped") {
      focusNext.current = focusedControl(deckRef.current);
      drop(profileId);
      setAnnouncement(back);
      return true;
    }
    return run(async (owner) => {
      const result =
        last.kind === "queued"
          ? await undoQuickQueue(owner, last.ref.id, last.ref.mediaType)
          : await undoQuickRating(owner, last.ref.id, last.ref.mediaType, last.value, last.wasWatched);
      if (result === "failed" || result === "profile-unavailable") return false;
      // "changed": storage moved on since this answer, and keeps what it has.
      drop(owner);
      setAnnouncement(back);
      return result !== "watched-failed";
    });
  }, [ready, profileId, commit, run, t]);

  // 1–4 answer, → has not seen it, ← takes the last answer back – while the
  // page or the card has focus, see `isCardShortcut`. A press that did nothing
  // keeps its default.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!isCardShortcut(event, deckRef.current)) return;
      const index = Number(event.key) - 1;
      let taken = false;
      if (index >= 0 && index < QUICK_RATE_SCORES.length) {
        const score = QUICK_RATE_SCORES[index];
        taken = rate(score.value, score.label[locale]);
      } else if (event.key === "ArrowRight") taken = skip();
      else if (event.key === "ArrowLeft") taken = undo();
      if (taken) event.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rate, skip, undo, locale]);

  // The card an answer brings gets the focus – once the answer is written, so
  // that its buttons are enabled again.
  const cardKey = current ? quickRateKey(current) : null;
  useEffect(() => {
    const control = focusNext.current;
    if (!control || busy) return;
    focusNext.current = null;
    focusCard(deckRef.current, control);
  }, [cardKey, busy]);

  const disabled = !ready || busy;

  return (
    <div className="space-y-12">
      <Progress said={said} />

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      {/* The keys' scope, and where focus goes after an answer. */}
      <div ref={deckRef}>
        {current ? (
          <article
            key={quickRateKey(current)}
            aria-labelledby="quick-rate-title"
            className="panel mx-auto flex max-w-3xl animate-fade-up flex-col items-center gap-6 p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-stretch sm:gap-8 sm:p-7"
          >
            <div className="relative aspect-2/3 w-40 shrink-0 overflow-hidden rounded-xl bg-surface-2 shadow-[var(--shadow-card)] sm:w-52">
              {current.posterPath && (
                <Image
                  src={getImageUrl(current.posterPath, "w342")}
                  alt={t(`Poster for ${current.title}`, `Plakát: ${current.title}`)}
                  fill
                  priority
                  sizes="(min-width: 640px) 208px, 160px"
                  className="object-cover"
                />
              )}
            </div>

            <div className="flex min-w-0 flex-1 flex-col">
              <p className="eyebrow">
                {current.mediaType === "movie" ? t("Movie", "Film") : t("TV series", "Seriál")}
                {current.releaseDate && ` · ${current.releaseDate.slice(0, 4)}`}
              </p>
              <h2
                id="quick-rate-title"
                tabIndex={-1}
                data-focus-heading
                className="heading-display mt-2 text-3xl text-fg outline-none sm:text-4xl"
              >
                {current.title}
              </h2>
              <p className="mt-2 text-fg-muted">{t("Seen it? What did you think?", "Viděli jste to? Jak se vám to líbilo?")}</p>

              <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label={t("Your answer", "Vaše odpověď")}>
                {QUICK_RATE_SCORES.map((score, index) => (
                  <button
                    key={score.value}
                    type="button"
                    data-control={`score-${score.value}`}
                    disabled={disabled}
                    onClick={() => rate(score.value, score.label[locale])}
                    className={cn(
                      "btn h-auto flex-col gap-0.5 px-2 py-2.5 text-sm",
                      index === QUICK_RATE_SCORES.length - 1 ? "btn-primary" : "btn-secondary",
                    )}
                  >
                    <span className="font-semibold">{score.label[locale]}</span>
                    <span className="tabular text-xs opacity-70">
                      {score.value}/10
                      <span className="sr-only">
                        {t(", key ", ", klávesa ")}
                        {index + 1}
                      </span>
                    </span>
                  </button>
                ))}
              </div>

              <div className="mt-2 grid grid-cols-2 gap-2">
                <button type="button" data-control="skip" disabled={disabled} onClick={skip} className="btn btn-ghost btn-sm">
                  {t("Haven't seen it", "Neznám to")}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </button>
                <button type="button" data-control="queue" disabled={disabled} onClick={queue} className="btn btn-ghost btn-sm">
                  <Bookmark className="size-4" aria-hidden="true" />
                  {t("Want to watch", "Chci vidět")}
                </button>
              </div>

              <div className="mt-auto flex items-center justify-between gap-4 pt-5 text-sm text-fg-subtle">
                <button
                  type="button"
                  data-control="undo"
                  onClick={undo}
                  disabled={disabled || answers.length === 0}
                  className="btn btn-ghost btn-sm -ml-3"
                >
                  <Undo2 className="size-4" aria-hidden="true" />
                  {t("Back", "Zpět")}
                </button>
                <p className="hidden sm:block" aria-hidden="true">
                  {t("Keys 1–4, → skip, ← back", "Klávesy 1–4, → neznám, ← zpět")}
                </p>
              </div>
            </div>

            {/* The next posters, fetched while this one is answered. */}
            <div className="hidden" aria-hidden="true">
              {upcoming.map(
                (title) =>
                  title.posterPath && (
                    <Image key={quickRateKey(title)} src={getImageUrl(title.posterPath, "w342")} alt="" width={1} height={1} loading="eager" />
                  ),
              )}
            </div>
          </article>
        ) : (
          <div className="panel mx-auto max-w-3xl p-8 text-center">
            <h2 tabIndex={-1} data-focus-heading className="text-xl font-semibold text-fg outline-none">
              {t("That was every card", "To byly všechny karty")}
            </h2>
            <p className="mt-2 text-fg-muted">
              {t(
                "Rate anything else from its own page – every score moves your recommendations.",
                "Další tituly můžete hodnotit na jejich stránkách – každé hodnocení posune vaše doporučení.",
              )}
            </p>
            {answers.length > 0 && (
              <button type="button" data-control="undo" onClick={undo} disabled={disabled} className="btn btn-ghost btn-sm mt-4">
                <Undo2 className="size-4" aria-hidden="true" />
                {t("Back", "Zpět")}
              </button>
            )}
          </div>
        )}
      </div>

      {done && (
        <section aria-label={t("Your picks", "Vaše tipy")} className="space-y-4">
          <RecommendedForYou />
          <div className="flex justify-center">
            <Link href="/" prefetch={false} className="btn btn-secondary">
              {t("Go to the home page", "Přejít na úvodní stránku")}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}

function Progress({ said }: { said: number }) {
  const t = useT();
  const locale = useLocale();
  const shown = Math.min(said, QUICK_RATE_GOAL);
  const done = said >= QUICK_RATE_GOAL;
  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-baseline justify-between gap-4 text-sm">
        <p className={cn("font-medium", done ? "text-success" : "text-fg")}>
          {done ? (
            <span className="inline-flex items-center gap-1.5">
              <Check className="size-4" aria-hidden="true" />
              {t("Done – your picks are below", "Hotovo – tipy pro vás jsou níž")}
            </span>
          ) : (
            t(
              `${formatNumber(shown, locale)} of ${QUICK_RATE_GOAL} answered`,
              `${formatNumber(shown, locale)} z ${QUICK_RATE_GOAL} odpovědí`,
            )
          )}
        </p>
        {done && (
          <p className="text-fg-subtle">
            {t("Keep going: every answer sharpens them", "Pokračujte: každá odpověď je zpřesní")}
          </p>
        )}
      </div>
      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-label={t("Answers", "Odpovědi")}
        aria-valuemin={0}
        aria-valuemax={QUICK_RATE_GOAL}
        aria-valuenow={shown}
      >
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-500 ease-[var(--ease-out-expo)]"
          style={{ width: `${(shown / QUICK_RATE_GOAL) * 100}%` }}
        />
      </div>
    </div>
  );
}
