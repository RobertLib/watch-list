"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Image from "next/image";
import Link from "@/i18n/Link";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  Clapperboard,
  Clock,
  Film,
  Flame,
  History,
  Info,
  Quote,
  RotateCcw,
  Search,
  Share2,
  Tags,
  Trophy,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { checkDailyGuess, getDailyPuzzle, searchMovies } from "@/lib/api";
import { toast } from "@/components/Toast";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { useTransientFlag } from "@/hooks/useTransientFlag";
import { useUtcDay } from "@/hooks/useUtcDay";
import {
  archiveBoardFor,
  buildShareText,
  effectiveStreak,
  getGameStateSnapshot,
  getServerGameStateSnapshot,
  playedOnTheDay,
  recordArchiveGuess,
  recordGuess,
  saveGameState,
  stateForDay,
  subscribeToGameState,
  type DailyBoard,
  type DailyGameState,
  type DailyGuess,
} from "@/lib/daily-game";
import {
  MAX_GUESSES,
  formatPuzzleDay,
  puzzleNumberForDay,
  todayUtc,
} from "@/lib/daily-puzzle";
import { NextPuzzleCountdown } from "@/components/NextPuzzleCountdown";
import { getImageUrl } from "@/lib/tmdb-image";
import { cn } from "@/lib/utils";
import type { DailyPuzzleView } from "@/lib/daily-puzzle-data";
import type { MediaItem } from "@/types/tmdb";
import { absoluteLocalizedUrl, localizeHref, movieHref } from "@/lib/routes";
import { shareText } from "@/lib/share-text";
import {
  DEFAULT_PROFILE_ID,
  getActiveProfileId,
  subscribeProfiles,
} from "@/lib/profiles";
import { withProfileStorage } from "@/lib/profile-storage";
import { withProfileRosterLock } from "@/lib/profile-roster-lock";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import {
  formatCount,
  formatNumber,
  pluralForm,
  type PluralForms,
} from "@/i18n/format";
import type { Locale } from "@/i18n/locale";

// Enough to type a title; the picker does the rest.
const SEARCH_DEBOUNCE_MS = 250;
const MAX_SUGGESTIONS = 6;
// Below this the box is not worth a round trip, and the suggestion list stays
// closed. Shared by the effect and the derivation that empties the list.
const MIN_QUERY_LENGTH = 2;
const NO_SUGGESTIONS: MediaItem[] = [];
const getServerProfileId = () => DEFAULT_PROFILE_ID;
// Long enough to read a sentence about where a guess went; the default three
// seconds is for "saved".
const LATE_GUESS_TOAST_MS = 10_000;

// The board's two columns on a wide screen: the picture and its six slots on
// the left, everything typed and revealed on the right. Shared with the
// skeleton, so the board lands exactly where its placeholder stood.
const BOARD_GRID =
  "grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-start lg:gap-8 xl:gap-10";

type SaveOutcome =
  | "saved"
  | "refused"
  | "skipped"
  | "unavailable"
  /** Landed after its day ended, on that day's archive board. */
  | "late"
  /** Landed after its day ended, and the archive board could not take it. */
  | "late-skipped";

/** "1 pokus", "3 pokusy", "5 pokusů" – also right after "na" ("na 5 pokusů"). */
const GUESS_FORMS: PluralForms = {
  en: ["guess", "guesses"],
  cs: ["pokus", "pokusy", "pokusů"],
};

/** "Zbývá 1 pokus", "Zbývají 3 pokusy", "Zbývá 5 pokusů": the verb agrees too. */
function guessesLeftCs(left: number): string {
  const verb = pluralForm(left, "cs", {
    en: ["", ""],
    cs: ["Zbývá", "Zbývají", "Zbývá"],
  });
  return `${verb} ${formatCount(left, "cs", GUESS_FORMS)}`;
}

/** What a screen reader hears once a guess is on the board. */
function describeGuess(
  title: string,
  board: DailyBoard,
  locale: Locale = "en",
): string {
  const used = board.guesses.length;
  const left = MAX_GUESSES - used;

  if (locale === "cs") {
    if (board.status === "won") {
      return `„${title}“ je správně. Uhodnuto na ${formatCount(used, locale, GUESS_FORMS)}.`;
    }
    if (board.status === "lost") return `„${title}“ to není. Došly vám pokusy.`;
    return `„${title}“ to není. ${guessesLeftCs(left)}.`;
  }

  if (board.status === "won") {
    return `${title} is right. Solved in ${used} ${used === 1 ? "guess" : "guesses"}.`;
  }
  if (board.status === "lost") return `${title} is not it. Out of guesses.`;
  return `${title} is not it. ${left} ${left === 1 ? "guess" : "guesses"} remaining.`;
}

/** The toast for a guess that arrived after midnight UTC closed its puzzle. */
function describeLateGuess(
  day: string,
  title: string,
  board: DailyBoard | null,
  locale: Locale = "en",
): string {
  if (locale === "cs") {
    const closed = `Hádanka #${puzzleNumberForDay(day)} se o půlnoci UTC uzavřela dřív, než se stihl uložit váš tip.`;

    if (!board) {
      return `${closed} Hádanka už byla dohraná nebo tenhle tip už obsahovala, takže se tip „${title}“ nezapočítal.`;
    }
    if (board.status === "won") {
      return `${closed} Tip „${title}“ byl správný – v archivu se uložil k té hádance jako dohnaný, do série se ale nepočítá.`;
    }
    if (board.status === "lost") {
      return `${closed} Tip „${title}“ správný nebyl a byl to poslední pokus na té hádance v archivu.`;
    }
    return `${closed} Tip „${title}“ se uložil k té hádance v archivu – dohrajte ji tam, do série se ale už nepočítá.`;
  }

  const closed = `Puzzle #${puzzleNumberForDay(day)} closed at midnight UTC before your guess was saved.`;

  if (!board) {
    return `${closed} The puzzle was already finished or had that guess, so ${title} was not counted.`;
  }
  if (board.status === "won") {
    return `${closed} ${title} was right – it is saved to that puzzle in the archive as a catch-up, not towards your streak.`;
  }
  if (board.status === "lost") {
    return `${closed} ${title} was not it, and was the last guess on that puzzle in the archive.`;
  }
  return `${closed} ${title} is saved to that puzzle in the archive – finish it there, though it no longer counts towards your streak.`;
}

/**
 * The daily film puzzle.
 *
 * One film a day, the same one for everybody, six guesses, and a streak worth
 * protecting. Guesses are picked from a search box rather than typed free-hand, so
 * a guess is a TMDB id and checking it is exact – no arguing about whether
 * "Star Wars" counts as "Episode IV".
 *
 * The same board plays an archived day when one is passed in. Only the bookkeeping
 * differs: an archive result is kept apart from the streak, because a streak has
 * to keep meaning "turned up on the day" rather than "worked through the back
 * catalogue". A past day that was played on the day is not replayed at all – the
 * board shows how it finished.
 */
export function DailyGame({ day: requestedDay }: { day?: string } = {}) {
  const profileId = useSyncExternalStore(
    subscribeProfiles,
    getActiveProfileId,
    getServerProfileId,
  );
  // Kept current across UTC midnight, so a tab left open overnight rolls onto
  // the new puzzle instead of offering yesterday's until something else
  // happens to re-render it.
  const today = useUtcDay();
  const day = requestedDay ?? today;
  const isArchive = day !== today;

  // A different day or profile owns a different board. Remount before loading
  // it so earned hints, revealed artwork and pending guesses cannot carry into
  // another person's game, even if that person's puzzle cannot be fetched.
  return (
    <PuzzleBoard
      key={`${profileId}-${day}-${isArchive}`}
      profileId={profileId}
      day={day}
      isArchive={isArchive}
    />
  );
}

function PuzzleBoard({
  profileId,
  day,
  isArchive,
}: {
  profileId: string;
  day: string;
  isArchive: boolean;
}) {
  const locale = useLocale();
  const t = useT();
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const [loadedPuzzle, setLoadedPuzzle] = useState<{
    view: DailyPuzzleView;
    guessCount: number;
    isOver: boolean;
  } | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const checking = useRef(false);
  // The puzzle could not be fetched. A rejected load used to be logged and
  // nothing else, which left the spinner up for as long as the tab was open.
  const [loadFailed, setLoadFailed] = useState(false);
  // Bumped by "Try again" – a dependency of the effect below, and the whole of
  // the retry mechanism. Nothing else reads it.
  const [attempt, setAttempt] = useState(0);

  // The board is stored state, read through a store rather than copied into local
  // state – so there is one copy, and a guess made here also updates the card on
  // the home page.
  const stored = useSyncExternalStore(
    subscribeToGameState,
    getGameStateSnapshot,
    getServerGameStateSnapshot,
  );

  // Rolling the board onto today is a derivation, not a write: opening the page
  // must not count as having played. An archived day leaves `today` alone – it
  // may well be a board still in progress.
  const state = useMemo(
    () => (isArchive ? stored : stateForDay(stored, day)),
    [stored, day, isArchive],
  );

  // A past day already played on the day is shown as it finished and never
  // reopened; `archiveBoardFor` hands it back finished, which is what keeps the
  // picker away. It is only a catch-up when it was missed.
  const board = isArchive ? archiveBoardFor(state, day) : state.today;
  const playedLive = isArchive && playedOnTheDay(state, day);
  const guessCount = board?.guesses.length ?? 0;
  const isOver = board ? board.status !== "playing" : false;
  // What a screen reader hears after a guess. Rendered into a region that is
  // always there, because a live region mounted with its text is not announced.
  const [announcement, setAnnouncement] = useState("");
  // Set when a guess here finishes the board: the picker that had focus goes
  // away with it, so the result takes focus once it is on screen.
  const [finishedHere, setFinishedHere] = useState(false);

  // A restore or reset in another tab can also rewind this profile's board.
  // Retain an older view only while its clues and artwork are still earned.
  const puzzle = loadedPuzzle &&
    loadedPuzzle.guessCount <= guessCount &&
    (!loadedPuzzle.isOver || isOver)
    ? loadedPuzzle.view
    : null;

  // Re-asked after every guess: the server decides which hints have been earned,
  // so the answer is never sitting in the page waiting to be found.
  useEffect(() => {
    let isCurrent = true;

    (async () => {
      try {
        const view = await getDailyPuzzle(day, guessCount, isOver);
        if (!isCurrent) return;
        if (!view) throw new Error("The daily puzzle could not be loaded");
        setLoadedPuzzle({ view, guessCount, isOver });
        setLoadFailed(false);
      } catch (error) {
        console.error("Error loading the daily puzzle:", error);
        if (isCurrent) setLoadFailed(true);
      }
    })();

    return () => {
      isCurrent = false;
    };
  }, [day, guessCount, isOver, attempt]);

  const retryLoad = useCallback(() => {
    setLoadFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!loadFailed) return;

    window.addEventListener("online", retryLoad);
    return () => window.removeEventListener("online", retryLoad);
  }, [loadFailed, retryLoad]);

  const checkProfile = useCallback((announceChange: boolean) => {
    try {
      if (getActiveProfileId({ strict: true }) === profileId) return true;
    } catch {
      toast.showToast(
        t(
          "Could not check your active profile. Reload the page and try again.",
          "Nepodařilo se ověřit váš aktivní profil. Načtěte stránku znovu a zkuste to ještě jednou.",
        ),
        "error",
      );
      return false;
    }

    if (announceChange) {
      toast.showToast(
        t(
          "Your active profile changed. Review the current puzzle and try again.",
          "Váš aktivní profil se změnil. Podívejte se na aktuální hádanku a zkuste to znovu.",
        ),
        "info",
      );
    }
    return false;
  }, [profileId, t]);

  const submitGuess = useCallback(
    async (item: MediaItem) => {
      if (isOver || checking.current) return;
      // Storage events from another tab can arrive after this click. The
      // rendered board owns the guess, even if the live keys already moved on.
      if (!checkProfile(true)) return;

      checking.current = true;
      setIsChecking(true);
      try {
        const correct = await checkDailyGuess(day, item.id);
        // A check can finish after midnight or after opening another archived
        // day or switching profiles in another tab.
        //
        // Midnight is the one that keeps the guess. The live board remounts onto
        // the new puzzle then, and a guess still in flight used to vanish with
        // it – no save, no word. It belongs to a day that has ended, so it goes
        // where that day's unfinished board goes: the archive, which continues
        // it without counting towards the streak. Leaving the page or opening
        // another day while the day is still running discards it, as before.
        const dayEnded = () => !isArchive && todayUtc() > day;
        if ((!isMounted.current && !dayEnded()) || !checkProfile(false)) return;
        const guess: DailyGuess = {
          id: item.id,
          title: item.title,
          correct,
        };

        // Hold the same lock as other tabs' guesses and restores, then read the
        // latest board. A request queued for the lock can outlive this board.
        // Widened rather than narrowed to null: it is assigned in the callback.
        let landed = null as DailyBoard | null;
        const saved = await withProfileRosterLock<SaveOutcome>(() => {
          const late = dayEnded();
          if ((!isMounted.current && !late) || !checkProfile(false)) return "skipped";
          // A clock that went backwards past midnight: no day to record against.
          if (!isArchive && todayUtc() < day) return "skipped";
          return withProfileStorage(profileId, () => {
            const latestState = getGameStateSnapshot({ strict: true });
            if (!isArchive && !late && latestState.today && latestState.today.day > day) return "skipped";
            // A late guess never reaches the live board, so it can neither
            // record a result for the day nor touch the streak.
            const onArchive = isArchive || late;
            const nextState = onArchive
              ? recordArchiveGuess(latestState, day, guess)
              : recordGuess(latestState, day, guess);
            if (nextState === latestState) return late ? "late-skipped" : "skipped";

            // The store notifies and the board re-reads only after saving.
            if (!saveGameState(nextState)) return "refused";
            landed = onArchive ? nextState.archive[day] ?? null : nextState.today;
            return late ? "late" : "saved";
          });
        }, "unavailable");
        if ((saved === "late" || saved === "late-skipped") && checkProfile(false)) {
          toast.showToast(
            describeLateGuess(day, item.title, landed, locale),
            "info",
            LATE_GUESS_TOAST_MS,
          );
        }
        if (saved === "saved" && landed && isMounted.current) {
          setAnnouncement(describeGuess(item.title, landed, locale));
          if (landed.status !== "playing") setFinishedHere(true);
        }
        // Said even after a midnight remount: that guess was kept on purpose,
        // so losing it to storage is not something to keep quiet about either.
        if ((saved === "refused" || saved === "unavailable") && (isMounted.current || dayEnded()) && checkProfile(false)) {
          toast.showToast(
            saved === "refused"
              ? t(
                  "Could not save that guess. Check your browser's storage settings and try again.",
                  "Tip se nepodařilo uložit. Zkontrolujte nastavení úložiště v prohlížeči a zkuste to znovu.",
                )
              : t(
                  "Could not safely save that guess. Reload the page and try again.",
                  "Tip se nepodařilo bezpečně uložit. Načtěte stránku znovu a zkuste to ještě jednou.",
                ),
            "error",
          );
        }
      } catch (error) {
        if (!isMounted.current || !checkProfile(false)) return;
        console.error("Error checking the guess:", error);
        toast.showToast(
          t(
            "Could not check that guess – try again",
            "Tip se nepodařilo ověřit – zkuste to znovu",
          ),
          "error",
        );
      } finally {
        checking.current = false;
        if (isMounted.current) setIsChecking(false);
      }
    },
    [isOver, day, isArchive, checkProfile, profileId, locale, t],
  );

  // Only when there is nothing to show instead. A re-ask that fails *after* a
  // guess leaves the previous view on screen – stale hints beat a blank board.
  if (loadFailed && !puzzle) {
    return (
      <div className="mx-auto max-w-md py-16 text-center sm:py-20">
        <div className="mx-auto mb-5 grid size-12 place-items-center rounded-xl bg-danger-soft text-danger ring-1 ring-inset ring-danger/20">
          <AlertTriangle className="size-5" aria-hidden="true" />
        </div>
        <p className="text-lg font-medium leading-snug text-fg">
          {locale === "cs" ? (
            isArchive
              ? "Tuhle hádanku se teď nepodařilo načíst."
              : "Dnešní hádanku se teď nepodařilo načíst."
          ) : (
            <>Could not load {isArchive ? "that" : "today's"} puzzle just now.</>
          )}
        </p>
        <button onClick={retryLoad} className="btn btn-primary mt-6">
          <RotateCcw className="size-4" aria-hidden="true" />
          {t("Try again", "Zkusit znovu")}
        </button>
      </div>
    );
  }

  if (!puzzle) {
    return <BoardSkeleton />;
  }

  const streak = effectiveStreak(state, day);
  const remaining = MAX_GUESSES - guessCount;
  const shownDay = formatPuzzleDay(day, locale);

  return (
    <div className="space-y-6">
      {/* The board's header: which puzzle, and what is riding on it. */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-line pb-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-fg-subtle tabular">
          {t("Puzzle", "Hádanka")} #{puzzle.number} · {shownDay}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {isArchive ? (
            <span className="tag h-7 gap-1.5 px-2.5 text-xs">
              <History className="size-3.5" aria-hidden="true" />
              {t("From the archive", "Z archivu")}
            </span>
          ) : (
            <>
              {streak > 0 && (
                <span className="tag h-7 gap-1.5 bg-accent-soft px-2.5 text-xs text-accent tabular">
                  <Flame className="size-3.5" aria-hidden="true" />
                  {locale === "cs" ? (
                    `${formatCount(streak, locale, { en: ["day", "days"], cs: ["den", "dny", "dní"] })} v řadě`
                  ) : (
                    <>{streak} day streak</>
                  )}
                </span>
              )}
              {state.bestStreak > 0 && (
                <span className="tag h-7 gap-1.5 px-2.5 text-xs tabular">
                  <Trophy className="size-3.5 text-fg-subtle" aria-hidden="true" />
                  {t("best", "rekord")} {formatNumber(state.bestStreak, locale)}
                </span>
              )}
            </>
          )}
        </div>
      </div>

      {isArchive && (
        <div className="flex gap-3 rounded-2xl border border-line bg-surface px-4 py-3.5">
          <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
          <p className="text-sm leading-relaxed text-fg-muted">
            {locale === "cs" ? (
              playedLive ? (
                <>
                  Hádanku #{puzzleNumberForDay(day)} jste hráli přímo v den, kdy
                  vyšla ({shownDay}), takže zůstává tak, jak skončila. Archiv je
                  na dohánění dnů, které jste vynechali.
                </>
              ) : (
                <>
                  Hádanka #{puzzleNumberForDay(day)} původně vyšla {shownDay}.
                  Počítá se do odznaku za archiv, do série ale ne – ta je za to,
                  že dorazíte v ten správný den.
                </>
              )
            ) : playedLive ? (
              <>
                You played puzzle #{puzzleNumberForDay(day)} on {day}, the day it
                ran, so it stays as it finished. The archive is for catching up on
                the days you missed.
              </>
            ) : (
              <>
                Puzzle #{puzzleNumberForDay(day)} originally ran on {day}. It
                counts towards your archive badge, but not towards the streak –
                that one is for turning up on the day.
              </>
            )}
          </p>
        </div>
      )}

      <p role="status" className="sr-only">
        {announcement}
      </p>

      {loadFailed && (
        <div className="panel">
          <LoadFailureNotice
            compact
            title={t("Could not refresh this puzzle", "Hádanku se nepodařilo obnovit")}
            description={
              isOver
                ? t(
                    "Your result is saved. Try again to reveal the film and share your result.",
                    "Váš výsledek je uložený. Zkuste to znovu – odhalí se film a výsledek budete moct sdílet.",
                  )
                : t(
                    "Your guesses are saved. Try again to load the latest clue and picture.",
                    "Vaše tipy jsou uložené. Zkuste to znovu a načte se nejnovější nápověda i obrázek.",
                  )
            }
            onRetry={retryLoad}
          />
        </div>
      )}

      <div className={BOARD_GRID}>
        {/* The picture and its six slots stay in view on a wide screen while
            the clues and guesses beside them grow. */}
        <div className="space-y-4 lg:sticky lg:top-24">
          <PuzzleImage
            src={puzzle.imageUrl}
            guessCount={guessCount}
            isOver={isOver}
          />

          {/* A result kept without its board has no guesses to draw, and six empty
              pips would read as a day never played. */}
          {!(isOver && guessCount === 0) && (
            <GuessPips guesses={board?.guesses ?? []} />
          )}
        </div>

        <div className="min-w-0 space-y-5">
          {!isOver && (
            <div className="space-y-3">
              <GuessPicker
                onPick={submitGuess}
                disabled={isChecking}
                alreadyGuessed={new Set((board?.guesses ?? []).map((g) => g.id))}
              />
              <p className="px-1 text-sm leading-relaxed text-fg-subtle">
                {locale === "cs" ? (
                  `${guessesLeftCs(remaining)}. Každý špatný tip zaostří obrázek a odemkne nápovědu.`
                ) : (
                  <>
                    {remaining} guess{remaining === 1 ? "" : "es"} left. Each wrong one
                    sharpens the image and unlocks a clue.
                  </>
                )}
              </p>
            </div>
          )}

          <Hints hints={puzzle.hints} />

          {board && board.guesses.length > 0 && (
            <ol className="space-y-2">
              {board.guesses.map((guess, index) => (
                <li
                  key={guess.id}
                  className={cn(
                    "flex animate-slide-up items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm",
                    guess.correct
                      ? "border-success/30 bg-success-soft font-medium text-fg"
                      : "border-line bg-white/[0.03] text-fg-muted",
                  )}
                >
                  <span className="w-4 shrink-0 text-center text-xs font-semibold text-fg-subtle tabular">
                    {index + 1}
                  </span>
                  {guess.correct ? (
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-success text-canvas">
                      <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                    </span>
                  ) : (
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-danger-soft text-danger">
                      <X className="size-3.5" strokeWidth={2.75} aria-hidden="true" />
                    </span>
                  )}
                  {/* The icons are the only other place this is said. */}
                  <span className="sr-only">
                    {guess.correct ? t("Right:", "Správně:") : t("Wrong:", "Špatně:")}
                  </span>
                  <span className="truncate">{guess.title}</span>
                </li>
              ))}
            </ol>
          )}

          {board && board.status !== "playing" && puzzle.answer && (
            <Result
              answer={puzzle.answer}
              puzzleNumber={puzzle.number}
              guesses={board.guesses}
              status={board.status}
              state={state}
              isArchive={isArchive}
              playedLive={playedLive}
              takeFocus={finishedHere}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * The board's shape while the puzzle is fetched, so it lands where its
 * placeholder stood instead of pushing the page about.
 */
function BoardSkeleton() {
  const t = useT();

  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{t("Loading...", "Načítání…")}</span>
      <div className="space-y-6" aria-hidden="true">
        <div className="flex items-center justify-between gap-4 border-b border-line pb-4">
          <div className="skeleton h-3.5 w-44 rounded-full" />
          <div className="skeleton h-7 w-28 rounded-full" />
        </div>
        <div className={BOARD_GRID}>
          <div className="space-y-4">
            <div className="skeleton aspect-video rounded-2xl" />
            <div className="grid grid-cols-6 gap-2">
              {Array.from({ length: MAX_GUESSES }).map((_, index) => (
                <div key={index} className="skeleton h-2 rounded-full" />
              ))}
            </div>
          </div>
          <div className="space-y-3">
            <div className="skeleton h-14 rounded-2xl" />
            <div className="skeleton h-4 w-3/4 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

function PuzzleImage({
  src,
  guessCount,
  isOver,
}: {
  src: string | null;
  guessCount: number;
  isOver: boolean;
}) {
  const t = useT();
  // The URL already names a progressively larger TMDB size; the blur on top is
  // polish rather than protection, which is why it can be pure CSS.
  const blur = isOver ? 0 : Math.max(0, 12 - guessCount * 2);

  if (!src) {
    return (
      <div className="grid aspect-video place-items-center rounded-2xl bg-surface-2 text-fg-subtle ring-1 ring-inset ring-line">
        <Film className="size-8" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div className="relative aspect-video overflow-hidden rounded-2xl bg-surface-2 shadow-card">
      {/* eslint-disable-next-line @next/next/no-img-element -- the size is chosen
          per guess, which is exactly what next/image would try to override */}
      <img
        src={src}
        alt={
          isOver
            ? t("Today's film", "Hledaný film")
            : t(
                "A blurred still from today's film, sharpening with each guess",
                "Rozmazaný záběr z hledaného filmu, který se s každým tipem zaostří",
              )
        }
        // A blurred picture fades to transparent at its edges; the slight
        // zoom keeps that fringe outside the frame until the reveal.
        className={cn(
          "size-full object-cover transition-[filter,scale] duration-700 ease-[var(--ease-out-expo)]",
          blur > 0 && "scale-[1.06]",
        )}
        style={{ filter: blur > 0 ? `blur(${blur}px)` : undefined }}
      />
      {/* Over the picture rather than on the frame, which the picture covers. */}
      <div
        className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/10"
        aria-hidden="true"
      />
    </div>
  );
}

function GuessPips({ guesses }: { guesses: DailyGuess[] }) {
  // The slot the next guess fills, while there is one to make.
  const finished =
    guesses.some((guess) => guess.correct) || guesses.length >= MAX_GUESSES;
  const next = finished ? -1 : guesses.length;

  return (
    <div className="grid grid-cols-6 gap-2" aria-hidden="true">
      {Array.from({ length: MAX_GUESSES }).map((_, index) => {
        const guess = guesses[index];
        return (
          <span
            key={index}
            className={cn(
              "h-2 rounded-full transition-colors duration-500",
              !guess && (index === next ? "bg-white/25" : "bg-white/10"),
              guess?.correct && "bg-success shadow-[0_0_14px_-2px_var(--color-success)]",
              guess && !guess.correct && "bg-danger",
            )}
          />
        );
      })}
    </div>
  );
}

function GuessPicker({
  onPick,
  disabled,
  alreadyGuessed,
}: {
  onPick: (item: MediaItem) => void;
  disabled: boolean;
  alreadyGuessed: Set<number>;
}) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<MediaItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  // Each keystroke starts its own request and they can return out of order, so
  // only the most recent one is allowed to write to state.
  const runId = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  function updateQuery(value: string) {
    if (value === query) return;

    // Include edits below the search threshold and picking a suggestion:
    // neither starts another request that could supersede an old answer.
    runId.current += 1;
    setQuery(value);
    if (value.trim().length < MIN_QUERY_LENGTH) {
      setFound([]);
      setIsSearching(false);
    }
  }

  const trimmed = query.trim();
  // Keep suggestions while another searchable query is being debounced. A
  // shorter query clears them in its input handler and never shows a list.
  const results = trimmed.length < MIN_QUERY_LENGTH ? NO_SUGGESTIONS : found;

  useEffect(() => {
    const trimmed = query.trim();

    if (trimmed.length < MIN_QUERY_LENGTH) return;

    const id = ++runId.current;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        // Films only, asked of the film search. The answer is always a film, and
        // filtering a mixed page instead lost the film outright whenever series
        // and people filled that page ("Friends", "Ray").
        const response = await searchMovies(trimmed, 1);
        if (id !== runId.current) return;

        setFound(response.results.slice(0, MAX_SUGGESTIONS));
      } catch (error) {
        console.error("Error searching for a guess:", error);
        if (id === runId.current) setFound([]);
      } finally {
        if (id === runId.current) setIsSearching(false);
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      runId.current += 1;
    };
  }, [query]);

  function pick(item: MediaItem) {
    if (disabled) return;

    // Clearing the query empties the list, and a suggestion that had focus goes
    // with it – focus fell to the page. It goes back to the box, where the next
    // guess is typed. Only when focus was in the list: a tap that never focused
    // the button (iOS) should not pop the keyboard back up.
    const focusWasInList = listRef.current?.contains(document.activeElement) ?? false;

    onPick(item);
    updateQuery("");
    if (focusWasInList) inputRef.current?.focus();
  }

  return (
    <div>
      <label htmlFor="daily-guess" className="sr-only">
        {t("Guess the film", "Hádejte film")}
      </label>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-fg-subtle"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id="daily-guess"
          type="text"
          autoComplete="off"
          value={query}
          // Native disabled blurs the focused box in browsers, which is exactly
          // where focus has just been put back after a pick. Read-only keeps it
          // focusable while a guess is being saved; the handlers refuse input.
          readOnly={disabled}
          aria-disabled={disabled}
          onChange={(event) => {
            if (!disabled) updateQuery(event.target.value);
          }}
          placeholder={t("Type a film title…", "Napište název filmu…")}
          // 1rem type: anything smaller makes iOS zoom the page on focus.
          className="field h-14 rounded-2xl pl-12 pr-11 text-base aria-disabled:cursor-wait aria-disabled:opacity-60"
        />
        {isSearching && (
          <span
            className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 animate-spin rounded-full border-2 border-fg/15 border-t-accent"
            aria-hidden="true"
          />
        )}
      </div>

      {isSearching && results.length === 0 && (
        <p className="popover mt-2 animate-scale-in px-4 py-3 text-sm text-fg-subtle">
          {t("Searching…", "Hledám…")}
        </p>
      )}

      {/* In the flow rather than floating: the list stays open until a pick
          or an edit closes it, and floating it would cover the clues below
          for as long as it did. */}
      {results.length > 0 && (
        <ul
          ref={listRef}
          className="popover mt-2 animate-scale-in space-y-0.5 p-1.5"
        >
          {results.map((item) => {
            const guessed = alreadyGuessed.has(item.id);
            return (
              <li key={item.id}>
                <button
                  onClick={() => pick(item)}
                  disabled={disabled || guessed}
                  className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-white/[0.06] focus-visible:bg-white/[0.08] focus-visible:-outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-fg-subtle">
                    <Film className="size-4" aria-hidden="true" />
                  </span>
                  <span className="truncate text-[0.9375rem] font-medium text-fg">
                    {item.title}
                  </span>
                  {item.release_date && (
                    <span className="shrink-0 text-sm text-fg-subtle tabular">
                      {item.release_date.slice(0, 4)}
                    </span>
                  )}
                  {guessed && (
                    <span className="tag ml-auto shrink-0">
                      {t("already guessed", "už tipnuto")}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/**
 * The decade clue in Czech. The puzzle hands it over as "1990s"; Czech says
 * "90. léta", which cannot tell the 1920s of "Metropolis" from the 2020s – so
 * the years are spelled out instead.
 */
function czechDecade(decade: string): string {
  const match = /^(\d{4})s$/.exec(decade);
  if (!match) return decade;
  const start = Number(match[1]);
  return `${start}–${start + 9}`;
}

function Hints({ hints }: { hints: DailyPuzzleView["hints"] }) {
  const locale = useLocale();
  const t = useT();
  const rows: Array<{
    label: string;
    value: string;
    icon: LucideIcon;
    /** Long enough to want the full width of the board. */
    wide?: boolean;
    /** A line from the poster, set as one. */
    quote?: boolean;
  }> = [];

  if (hints.decade) {
    rows.push({
      label: t("Released", "Premiéra"),
      value:
        locale === "cs"
          ? `v letech ${czechDecade(hints.decade)}`
          : `The ${hints.decade}`,
      icon: CalendarDays,
    });
  }
  if (hints.genres?.length) {
    rows.push({
      label: t("Genre", "Žánr"),
      value: hints.genres.join(", "),
      icon: Tags,
    });
  }
  if (hints.runtime) {
    rows.push({
      label: t("Runtime", "Stopáž"),
      value:
        locale === "cs"
          ? formatCount(hints.runtime, locale, {
              en: ["minute", "minutes"],
              cs: ["minuta", "minuty", "minut"],
            })
          : `${hints.runtime} minutes`,
      icon: Clock,
    });
  }
  // A film with no tagline on TMDB still spends its rung – saying so is honest,
  // and silently skipping to the cast would give away a stronger clue early.
  if ("tagline" in hints) {
    rows.push({
      label: t("Tagline", "Slogan"),
      value: hints.tagline || t("No tagline on record", "Slogan neuveden"),
      icon: Quote,
      wide: true,
      quote: Boolean(hints.tagline),
    });
  }
  if ("director" in hints) {
    rows.push({
      label: t("Directed by", "Režie"),
      value: hints.director || t("Not credited on TMDb", "Na TMDb neuvedeno"),
      icon: Clapperboard,
    });
  }
  if (hints.cast?.length) {
    rows.push({
      label: t("Starring", "Hrají"),
      value: hints.cast.join(", "),
      icon: Users,
      wide: true,
    });
  }

  if (rows.length === 0) return null;

  return (
    <dl className="grid gap-2.5 sm:grid-cols-2">
      {rows.map((row) => {
        const Icon = row.icon;
        return (
          // Each clue slides in as it is earned; the ones already on the
          // board keep their place, so only the new one moves.
          <div
            key={row.label}
            className={cn(
              "animate-slide-up rounded-2xl border border-line bg-surface px-4 py-3.5",
              row.wide && "sm:col-span-2",
            )}
          >
            <dt className="flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-fg-subtle">
              <Icon className="size-3.5" aria-hidden="true" />
              {row.label}
            </dt>
            <dd
              className={cn(
                "mt-1.5 text-fg",
                row.quote
                  ? "font-display text-xl italic leading-snug"
                  : "text-[0.9375rem] font-medium leading-snug",
              )}
            >
              {row.value}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function Result({
  answer,
  puzzleNumber,
  guesses,
  status,
  state,
  isArchive,
  playedLive,
  takeFocus,
}: {
  answer: NonNullable<DailyPuzzleView["answer"]>;
  puzzleNumber: number;
  guesses: DailyGuess[];
  status: "won" | "lost";
  state: DailyGameState;
  isArchive: boolean;
  /** An archived day that was played on the day, shown as it finished. */
  playedLive: boolean;
  /** The guess that finished the board was made here, and its picker is gone. */
  takeFocus: boolean;
}) {
  const locale = useLocale();
  const t = useT();
  const [copied, markCopied] = useTransientFlag(2500);
  const heading = useRef<HTMLParagraphElement>(null);
  // A result from the day kept without its board: the outcome is known, the
  // guesses that led there are not.
  const resultOnly = guesses.length === 0;

  useEffect(() => {
    if (takeFocus) heading.current?.focus();
  }, [takeFocus]);

  async function share() {
    // Always the front door, never the archived day – a link to the exact puzzle
    // would spoil it for whoever follows it.
    const url =
      typeof window === "undefined"
        ? absoluteLocalizedUrl("/daily", locale)
        : `${window.location.origin}${localizeHref("/daily", locale)}`;
    // A day played on the day is no catch-up, wherever it is shared from.
    const text = buildShareText(
      puzzleNumber,
      guesses,
      status,
      url,
      isArchive && !playedLive,
      locale,
    );

    // A dismissed share sheet is an answer, not a failure – see `shareText`.
    const outcome = await shareText(text);
    if (outcome === "copied") markCopied();
    else if (outcome === "failed") {
      toast.showToast(
        t("Could not copy your result", "Výsledek se nepodařilo zkopírovat"),
        "error",
      );
    }
  }

  const winRate =
    state.played > 0 ? Math.round((state.won / state.played) * 100) : 0;

  return (
    <div
      className={cn(
        "relative animate-fade-up overflow-hidden rounded-2xl border bg-surface p-5 shadow-card sm:p-6",
        status === "won" ? "border-success/30" : "border-line",
      )}
    >
      {/* A wash of the result's colour across the top of the card. */}
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-40 bg-linear-to-b to-transparent",
          status === "won" ? "from-success/[0.12]" : "from-white/[0.04]",
        )}
        aria-hidden="true"
      />

      <div className="relative flex items-start gap-4 sm:gap-5">
        <div className="relative grid aspect-2/3 w-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-2 text-fg-subtle shadow-card ring-1 ring-inset ring-line sm:w-24">
          {answer.posterPath ? (
            <Image
              src={getImageUrl(answer.posterPath, "w185")}
              alt={answer.title}
              fill
              className="object-cover"
            />
          ) : (
            <Film className="size-6" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 pt-0.5">
          <p
            ref={heading}
            tabIndex={-1}
            className={cn(
              "flex items-center gap-1.5 text-sm font-semibold focus:outline-none",
              status === "won" ? "text-success" : "text-danger",
            )}
          >
            {status === "won" ? (
              <Trophy className="size-4 shrink-0" aria-hidden="true" />
            ) : (
              <X className="size-4 shrink-0" strokeWidth={2.75} aria-hidden="true" />
            )}
            {status === "won"
              ? resultOnly
                ? t("Solved on the day", "Vyřešeno ještě ten den")
                : t(
                    `Got it in ${guesses.length}!`,
                    `Máte to na ${guesses.length}. pokus!`,
                  )
              : resultOnly
                ? t("Not solved on the day", "Ten den nevyřešeno")
                : t("Out of guesses", "Došly pokusy")}
          </p>
          <div className="mt-2">
            <Link
              href={movieHref(answer.slug)}
              prefetch={false}
              className="heading-display text-[1.75rem] text-fg transition-colors hover:text-accent sm:text-3xl"
            >
              {answer.title}
            </Link>
            {answer.year && (
              <span className="ml-2 text-sm text-fg-subtle tabular">{answer.year}</span>
            )}
          </div>
          {answer.overview && (
            <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-fg-muted">
              {answer.overview}
            </p>
          )}
        </div>
      </div>

      {!isArchive && (
        <div className="relative mt-5 grid grid-cols-3 gap-2">
          {locale === "cs" ? (
            <>
              <ResultStat label="Odehráno" value={formatNumber(state.played, locale)} />
              <ResultStat label="Vyhráno" value={`${formatNumber(winRate, locale)} %`} />
              {state.bestStreak > 0 && (
                <ResultStat
                  label="Nejdelší série"
                  value={formatNumber(state.bestStreak, locale)}
                />
              )}
            </>
          ) : (
            <>
              <ResultStat label="Played" value={String(state.played)} />
              <ResultStat label="Won" value={`${winRate}%`} />
              {state.bestStreak > 0 && (
                <ResultStat label="Best streak" value={String(state.bestStreak)} />
              )}
            </>
          )}
        </div>
      )}

      <div className="relative mt-5 flex flex-wrap gap-2.5">
        {/* The grid is the whole of a shared result; without the guesses there
            is nothing to post. */}
        {!resultOnly && (
          <button onClick={share} className="btn btn-primary w-full">
            {copied ? (
              <Check className="size-[18px]" aria-hidden="true" />
            ) : (
              <Share2 className="size-[18px]" aria-hidden="true" />
            )}
            {copied
              ? t("Copied", "Zkopírováno")
              : t("Share result", "Sdílet výsledek")}
          </button>
        )}
        <Link
          href={movieHref(answer.slug)}
          prefetch={false}
          className="btn btn-secondary flex-auto"
        >
          <Film className="size-[18px]" aria-hidden="true" />
          {t("About this film", "O filmu")}
        </Link>
        <Link
          href="/daily/archive"
          prefetch={false}
          className="btn btn-secondary flex-auto"
        >
          <History className="size-[18px]" aria-hidden="true" />
          {isArchive
            ? t("Back to the archive", "Zpět do archivu")
            : t("Play an older one", "Zahrát si starší")}
        </Link>
      </div>

      {/* The one moment a countdown is worth showing: the board is finished, and
          the honest answer to "what now" is a time. */}
      {!isArchive && (
        <p className="relative mt-6 grid gap-2.5 border-t border-line pt-5">
          <span className="flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-fg-subtle">
            <Clock className="size-3.5" aria-hidden="true" />
            {t("Next puzzle in", "Další hádanka za")}
          </span>{" "}
          <NextPuzzleCountdown />
        </p>
      )}
    </div>
  );
}

/** One figure from the player's record under a finished board. */
function ResultStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col justify-between gap-1 rounded-xl bg-white/[0.04] px-3 py-2.5 ring-1 ring-inset ring-line">
      <p className="text-[0.6875rem] font-semibold uppercase leading-tight tracking-[0.06em] text-fg-subtle">
        {label}
      </p>
      <p className="text-xl font-semibold text-fg tabular">{value}</p>
    </div>
  );
}
