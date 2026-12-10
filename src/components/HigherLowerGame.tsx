"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "@/i18n/Link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  Flame,
  RotateCcw,
  Share2,
  Trophy,
  X,
} from "lucide-react";
import { StarIcon } from "@/components/icons";
import { getRatingDuel, resolveRatingDuel } from "@/lib/api";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { toast } from "@/components/Toast";
import {
  EMPTY_RECORD,
  HIGHER_LOWER_STORAGE_KEY,
  buildHigherLowerShareText,
  getRecord,
  recordRound,
  saveRecord,
  type HigherLowerRecord,
} from "@/lib/higher-lower";
import { getActiveProfileId, subscribeProfiles } from "@/lib/profiles";
import { isProfileStoreEvent, withProfileStorage } from "@/lib/profile-storage";
import { withProfileRosterLock } from "@/lib/profile-roster-lock";
import { getImageUrl } from "@/lib/tmdb-image";
import { cn } from "@/lib/utils";
import {
  isPoolExhausted,
  type DuelFilm,
  type RatedFilm,
} from "@/lib/rating-duel-data";
import { absoluteLocalizedUrl, localizeHref, movieHref } from "@/lib/routes";
import { shareText } from "@/lib/share-text";
import { useTransientFlag } from "@/hooks/useTransientFlag";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatNumber } from "@/i18n/format";
import type { Locale } from "@/i18n/locale";

/**
 * A TMDB score to one decimal: "7.5", or "7,5" on a Czech page. English keeps
 * `toFixed`, which is what it has always printed.
 */
function formatScore(score: number, locale: Locale): string {
  return locale === "en"
    ? score.toFixed(1)
    : formatNumber(score, locale, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      });
}

// One shape for a card and its placeholder: a wide still when the pair is
// stacked on a phone, squarer once they stand side by side.
const CARD_SHAPE = "aspect-video sm:aspect-[4/3] lg:aspect-[16/11]";

type Phase =
  | "loading"
  | "playing"
  /** A guess is being settled: the pair stays up, the choices wait. */
  | "judging"
  | "revealed"
  | "over"
  /** Every film in the pool has been shown: the run ends on a right answer. */
  | "complete"
  | "error"
  | "next-error";

/**
 * Higher or lower, on TMDB's average score.
 *
 * The daily puzzle is over in two minutes and then there is nothing to do until
 * tomorrow. This is what fills that gap: no schedule, no limit, and a record that
 * only moves by playing one more round.
 *
 * The UI reveals the challenger's score after the guess. Catalogue reads run in
 * the browser, so the game relies on the player's honour.
 */
export function HigherLowerGame() {
  const locale = useLocale();
  const t = useT();
  const [champion, setChampion] = useState<RatedFilm | null>(null);
  const [challenger, setChallenger] = useState<DuelFilm | null>(null);
  const [revealed, setRevealed] = useState<number | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [streak, setStreak] = useState(0);
  const [record, setRecord] = useState<HigherLowerRecord>(EMPTY_RECORD);
  // Only this tab's unsaved rounds: already persisted rounds belong to storage,
  // which may have advanced in another tab before the next result arrives.
  const pendingRecord = useRef<HigherLowerRecord>(EMPTY_RECORD);
  const profileId = useRef<string | null>(null);
  const runVersion = useRef(0);
  const pendingRoundVersion = useRef<number | null>(null);
  const isMounted = useRef(false);
  // Whether this run has saved a streak above the best that stood before it.
  // Comparing the final streak with `record.best` cannot say: the record is
  // raised as the run goes, so a run that only equalled the old best matched it
  // too and was congratulated on "a new best".
  const [beatBest, setBeatBest] = useState(false);

  // Each control that takes a click is replaced by the next one once the round
  // moves on, and focus would otherwise fall back to the page. `focusNext` says
  // where it goes when the next phase renders; set only by the player's own
  // clicks, so loading the page never pulls focus anywhere.
  const choicesRef = useRef<HTMLButtonElement>(null);
  const nextRoundRef = useRef<HTMLButtonElement>(null);
  const playAgainRef = useRef<HTMLButtonElement>(null);
  const focusNext = useRef<"choices" | "result" | null>(null);

  // Everything already shown this run, so a long streak never repeats a film.
  const seen = useRef<number[]>([]);
  const [runId, setRunId] = useState(0);

  useEffect(() => {
    isMounted.current = true;
    const active = getActiveProfileId();
    profileId.current = active;
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- hydrating from
       a browser-only store, like every other stored record here */
    setRecord(withProfileStorage(active, getRecord));

    const refresh = () => {
      const active = getActiveProfileId();
      if (active !== profileId.current) {
        profileId.current = active;
        pendingRecord.current = EMPTY_RECORD;
        runVersion.current += 1;
        setChampion(null);
        setChallenger(null);
        setRevealed(null);
        setStreak(0);
        setBeatBest(false);
        setPhase("loading");
        setRunId((id) => id + 1);
      }
      setRecord(withProfileStorage(active, getRecord));
    };
    const onStorage = (event: StorageEvent) => {
      if (isProfileStoreEvent(event.key, HIGHER_LOWER_STORAGE_KEY)) refresh();
    };
    const unsubscribeProfiles = subscribeProfiles(refresh);
    window.addEventListener("storage", onStorage);
    return () => {
      isMounted.current = false;
      runVersion.current += 1;
      unsubscribeProfiles();
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // Bumped to start a fresh run. The opening pair is fetched in an effect rather
  // than in the click handler so mounting and restarting take the same path –
  // and so a run abandoned mid-request cannot write to a component that moved on.
  useEffect(() => {
    let isCurrent = true;
    const version = runVersion.current;
    const active = getActiveProfileId();

    (async () => {
      try {
        const duel = await getRatingDuel([], true);
        if (!isCurrent || version !== runVersion.current || active !== getActiveProfileId()) return;

        if (!duel?.champion) {
          setPhase("error");
          return;
        }

        seen.current = [duel.champion.id, duel.challenger.id];
        setChampion(duel.champion);
        setChallenger(duel.challenger);
        setRevealed(null);
        setStreak(0);
        setBeatBest(false);
        setPhase("playing");
      } catch (error) {
        console.error("Error starting higher or lower:", error);
        if (isCurrent && version === runVersion.current && active === getActiveProfileId()) setPhase("error");
      }
    })();

    return () => {
      isCurrent = false;
    };
  }, [runId]);

  // Focus follows the round. Runs after the phase has rendered, so the control
  // it moves to exists.
  useEffect(() => {
    if (focusNext.current === "result") {
      if (phase === "revealed") nextRoundRef.current?.focus();
      else if (phase === "over" || phase === "complete") playAgainRef.current?.focus();
      else return;
    } else if (focusNext.current === "choices") {
      if (phase !== "playing") return;
      choicesRef.current?.focus();
    } else {
      return;
    }
    focusNext.current = null;
  }, [phase]);

  function restart() {
    runVersion.current += 1;
    focusNext.current = "choices";
    setPhase("loading");
    setRunId((id) => id + 1);
  }

  async function guess(direction: "higher" | "lower") {
    const active = profileId.current;
    const version = runVersion.current;
    if (phase !== "playing" || pendingRoundVersion.current === version || !champion || !challenger || active === null || active !== getActiveProfileId()) return;

    pendingRoundVersion.current = version;
    // Not "loading": that takes the pair and the choices off the screen, and the
    // button just pressed – focus included – with them.
    setPhase("judging");
    const isCurrent = () => isMounted.current && version === runVersion.current && active === getActiveProfileId();

    try {
      const result = await resolveRatingDuel(
        champion.rating,
        challenger.id,
        direction,
      );
      if (!isCurrent()) return;

      if (!result) {
        toast.showToast(
          t(
            "Could not settle that round – try again",
            "Kolo se nepodařilo vyhodnotit – zkuste to znovu",
          ),
          "error",
        );
        setPhase("playing");
        return;
      }
      focusNext.current = "result";

      setRevealed(result.challengerRating);

      const nextStreak = result.correct ? streak + 1 : streak;
      setStreak(nextStreak);

      // Retain this tab's round even if the browser cannot acquire the lock.
      // The shared record is read only after other rounds/restores finish.
      pendingRecord.current = recordRound(pendingRecord.current, nextStreak);
      const saved = await withProfileRosterLock<"saved" | "refused" | "skipped" | "unavailable">(() => {
        if (!isCurrent()) return "skipped";
        return withProfileStorage(active, () => {
          const stored = getRecord({ strict: true });
          const updated = {
            best: Math.max(stored.best, pendingRecord.current.best),
            totalRounds: stored.totalRounds + pendingRecord.current.totalRounds,
          };
          if (!saveRecord(updated)) return "refused";
          pendingRecord.current = EMPTY_RECORD;
          setRecord(updated);
          // Strictly above what stood before this save; equalling it is not
          // a new best.
          if (nextStreak > stored.best) setBeatBest(true);
          return "saved";
        });
      }, "unavailable");
      if (!isCurrent()) return;
      if (saved === "refused" || saved === "unavailable") {
        toast.showToast(
          saved === "refused"
            ? t(
                "Your browser would not save this round. Check its storage settings; you can keep playing.",
                "Prohlížeč toto kolo neuložil. Zkontrolujte nastavení úložiště; hrát můžete dál.",
              )
            : t(
                "Could not safely save this round. You can keep playing; another round will retry the save.",
                "Kolo se nepodařilo bezpečně uložit. Hrát můžete dál – s dalším kolem se uložení zkusí znovu.",
              ),
          "error",
        );
      }
      setPhase(result.correct ? "revealed" : "over");
    } catch (error) {
      if (!isCurrent()) return;
      console.error("Error resolving the round:", error);
      toast.showToast(
        t(
          "Could not settle that round – try again",
          "Kolo se nepodařilo vyhodnotit – zkuste to znovu",
        ),
        "error",
      );
      setPhase("playing");
    } finally {
      if (pendingRoundVersion.current === version) pendingRoundVersion.current = null;
    }
  }

  function next() {
    if (phase !== "revealed" || !challenger || revealed === null || profileId.current !== getActiveProfileId()) return;

    // The film just judged becomes the one to beat – which is what makes this a
    // run rather than a series of unrelated pairs.
    const promoted: RatedFilm = { ...challenger, rating: revealed };
    focusNext.current = "choices";
    setChampion(promoted);
    setChallenger(null);
    setRevealed(null);
    void loadNextChallenger();
  }

  // Retrying a failed load keeps the promoted film, streak and seen list. A
  // wrong answer ends the run, and so does running out of films – an
  // unavailable opponent does not.
  async function loadNextChallenger() {
    if (profileId.current !== getActiveProfileId()) return;

    setPhase("loading");
    const version = ++runVersion.current;
    const active = getActiveProfileId();
    const isCurrent = () => isMounted.current && version === runVersion.current && active === getActiveProfileId();

    try {
      const duel = await getRatingDuel(seen.current, false);
      if (!isCurrent()) return;
      if (!duel) {
        // A pool with nothing left to draw is the end of the run, not an
        // error: "Try again" could never succeed there. Anything else – an
        // outage, a rate limit – is worth retrying.
        if (isPoolExhausted(seen.current)) {
          focusNext.current = "result";
          setPhase("complete");
        } else {
          setPhase("next-error");
        }
        return;
      }

      seen.current = [...seen.current, duel.challenger.id];
      setChallenger(duel.challenger);
      setPhase("playing");
    } catch (error) {
      if (!isCurrent()) return;
      console.error("Error loading the next round:", error);
      setPhase("next-error");
    }
  }

  if (phase === "error" || phase === "next-error") {
    return (
      <div className="mx-auto max-w-md py-16 text-center sm:py-20">
        <div className="mx-auto mb-5 grid size-12 place-items-center rounded-xl bg-danger-soft text-danger ring-1 ring-inset ring-danger/20">
          <AlertTriangle className="size-5" aria-hidden="true" />
        </div>
        <p className="text-lg font-medium leading-snug text-fg">
          {phase === "next-error"
            ? t(
                "Could not load the next film just now. Your streak is still intact.",
                "Další film se teď nepodařilo načíst. Vaše série ale trvá dál.",
              )
            : t(
                "Could not load a pair of films just now.",
                "Dvojici filmů se teď nepodařilo načíst.",
              )}
        </p>
        <button
          onClick={phase === "next-error" ? loadNextChallenger : restart}
          className="btn btn-primary mt-6"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          {t("Try again", "Zkusit znovu")}
        </button>
      </div>
    );
  }

  if (!champion) {
    return <DuelSkeleton />;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 sm:space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span
          className={cn(
            "tag h-8 gap-1.5 px-3 text-sm font-medium",
            streak > 0 && "bg-accent-soft text-accent",
          )}
        >
          <Flame className="size-4" aria-hidden="true" />
          {t("Streak", "Série")}{" "}
          <span
            className={cn(
              "font-semibold tabular",
              streak > 0 ? "text-accent" : "text-fg",
            )}
          >
            {streak}
          </span>
        </span>
        {record.best > 0 && (
          <span className="tag h-8 gap-1.5 px-3 text-sm font-medium tabular">
            <Trophy className="size-4 text-fg-subtle" aria-hidden="true" />
            {t("best", "rekord")} {formatNumber(record.best, locale)}
          </span>
        )}
      </div>

      {/* The face-off: the film to beat, and the one being guessed. Side by
          side from a small tablet up, stacked on a phone. */}
      <div className="relative grid gap-3 sm:grid-cols-2 sm:gap-5">
        <FilmCard film={champion} rating={champion.rating} />
        {challenger ? (
          <FilmCard
            film={challenger}
            rating={revealed}
            highlight={phase === "over"}
            confirmed={phase === "revealed"}
          />
        ) : (
          phase === "loading" && (
            <div
              className={cn("skeleton rounded-2xl", CARD_SHAPE)}
              aria-hidden="true"
            />
          )
        )}
        {(challenger || phase === "loading") && (
          <div
            className="glass pointer-events-none absolute left-1/2 top-1/2 z-10 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full font-display text-xl italic text-fg shadow-pop sm:size-14 sm:text-2xl"
            aria-hidden="true"
          >
            {t("vs", "vs")}
          </div>
        )}
      </div>

      {/* Always rendered, so a result written into it is announced; a region
          that mounts already holding its text is not. */}
      <p role="status" className="sr-only">
        {phase === "revealed" && challenger && revealed !== null
          ? t(
              `Correct. ${challenger.title} scored ${revealed.toFixed(1)}. Streak ${streak}.`,
              `Správně. „${challenger.title}“ má hodnocení ${formatScore(revealed, locale)}. Série ${streak}.`,
            )
          : phase === "over" && challenger && revealed !== null
            ? t(
                `That one went the other way. ${challenger.title} scored ${revealed.toFixed(1)}. You got ${streak} right${beatBest ? " – a new best" : ""}.`,
                `Tentokrát vedle. „${challenger.title}“ má hodnocení ${formatScore(revealed, locale)}. Správných odpovědí v řadě: ${streak}${beatBest ? " – nový rekord" : ""}.`,
              )
            : phase === "complete"
              ? t(
                  `You have seen every film in the game. Final score ${streak}${beatBest ? " – a new best" : ""}.`,
                  `Viděli jste všechny filmy ve hře. Konečné skóre ${streak}${beatBest ? " – nový rekord" : ""}.`,
                )
              : ""}
      </p>

      {(phase === "playing" || phase === "judging") && challenger && (
        <div className="space-y-5 text-center">
          <p className="mx-auto max-w-xl text-base leading-relaxed text-fg-muted sm:text-lg">
            {locale === "cs" ? (
              <>
                Má <span className="font-semibold text-fg">{challenger.title}</span> vyšší,
                nebo nižší hodnocení než{" "}
                <span className="font-semibold text-fg">{champion.title}</span>?
              </>
            ) : (
              <>
                Did <span className="font-semibold text-fg">{challenger.title}</span> score
                higher or lower than{" "}
                <span className="font-semibold text-fg">{champion.title}</span>?
              </>
            )}
          </p>
          {/* Kept on screen while the round is settled, aria-disabled rather
              than disabled: native disabled blurs the button just pressed,
              and unmounting it – as the spinner used to – loses focus too.
              `guess` refuses a second answer while one is pending. */}
          <div
            className="mx-auto grid max-w-md grid-cols-2 gap-3"
            aria-busy={phase === "judging"}
          >
            <button
              ref={choicesRef}
              onClick={() => guess("higher")}
              aria-disabled={phase === "judging"}
              className="btn btn-secondary btn-lg h-14 text-base aria-disabled:cursor-wait aria-disabled:opacity-60"
            >
              <span className="grid size-7 place-items-center rounded-full bg-success-soft text-success">
                <ArrowUp className="size-4" strokeWidth={2.5} aria-hidden="true" />
              </span>
              {t("Higher", "Vyšší")}
            </button>
            <button
              onClick={() => guess("lower")}
              aria-disabled={phase === "judging"}
              className="btn btn-secondary btn-lg h-14 text-base aria-disabled:cursor-wait aria-disabled:opacity-60"
            >
              <span className="grid size-7 place-items-center rounded-full bg-danger-soft text-danger">
                <ArrowDown className="size-4" strokeWidth={2.5} aria-hidden="true" />
              </span>
              {t("Lower", "Nižší")}
            </button>
          </div>
        </div>
      )}

      {phase === "loading" && (
        <div className="flex min-h-14 items-center justify-center">
          <LoadingSpinner />
        </div>
      )}

      {phase === "revealed" && (
        <div className="flex animate-fade-up flex-col items-center gap-5 text-center">
          <p className="flex items-center gap-2.5 text-lg font-semibold text-success">
            <span className="grid size-7 place-items-center rounded-full bg-success text-canvas">
              <Check className="size-4" strokeWidth={3} aria-hidden="true" />
            </span>
            {t("Correct.", "Správně!")}
          </p>
          <button
            ref={nextRoundRef}
            onClick={next}
            className="btn btn-primary btn-lg min-w-48"
          >
            {t("Next round", "Další kolo")}
            <ArrowRight className="size-[18px]" aria-hidden="true" />
          </button>
        </div>
      )}

      {phase === "complete" && (
        <div className="panel mx-auto max-w-xl animate-fade-up p-6 text-center shadow-card sm:p-8">
          <div className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl bg-success-soft text-success ring-1 ring-inset ring-success/25">
            <Trophy className="size-6" aria-hidden="true" />
          </div>
          <p className="heading-display text-3xl text-fg sm:text-4xl">
            {t(
              "That was every film in the game.",
              "To byly všechny filmy ve hře.",
            )}
          </p>
          <p className="mt-3 text-fg-muted tabular">
            {t("Final score", "Konečné skóre")} {streak}
            {beatBest && t(" – a new best.", " – nový rekord!")}
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              ref={playAgainRef}
              onClick={restart}
              className="btn btn-primary btn-lg"
            >
              <RotateCcw className="size-[18px]" aria-hidden="true" />
              {t("Play again", "Hrát znovu")}
            </button>
            <ShareRunButton streak={streak} beatBest={beatBest} />
          </div>
        </div>
      )}

      {phase === "over" && (
        <div className="panel mx-auto max-w-xl animate-fade-up p-6 text-center shadow-card sm:p-8">
          <div
            className={cn(
              "mx-auto mb-5 grid size-14 place-items-center rounded-2xl ring-1 ring-inset",
              beatBest
                ? "bg-accent-soft text-accent ring-accent/25"
                : "bg-danger-soft text-danger ring-danger/20",
            )}
          >
            {beatBest ? (
              <Trophy className="size-6" aria-hidden="true" />
            ) : (
              <X className="size-6" strokeWidth={2.5} aria-hidden="true" />
            )}
          </div>
          <p className="heading-display text-3xl text-fg sm:text-4xl">
            {t("That one went the other way.", "Tentokrát vedle.")}
          </p>
          <p className="mt-3 text-sm text-fg-muted tabular sm:text-base">
            {locale === "cs"
              ? streak === 0
                ? "Tentokrát bez jediné trefy"
                : `Trefili jste ${streak}× za sebou`
              : <>You got {streak} right</>}
            {beatBest && t(" – a new best.", " – nový rekord!")}
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              ref={playAgainRef}
              onClick={restart}
              className="btn btn-primary btn-lg"
            >
              <RotateCcw className="size-[18px]" aria-hidden="true" />
              {t("Play again", "Hrát znovu")}
            </button>
            <ShareRunButton streak={streak} beatBest={beatBest} />
          </div>
        </div>
      )}
    </div>
  );
}

/** The face-off's shape while the opening pair is fetched. */
function DuelSkeleton() {
  const t = useT();

  return (
    <div role="status" aria-live="polite" className="mx-auto max-w-5xl">
      <span className="sr-only">{t("Loading...", "Načítání…")}</span>
      <div className="space-y-6 sm:space-y-8" aria-hidden="true">
        <div className="skeleton h-8 w-28 rounded-full" />
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-5">
          <div className={cn("skeleton rounded-2xl", CARD_SHAPE)} />
          <div className={cn("skeleton rounded-2xl", CARD_SHAPE)} />
        </div>
        <div className="space-y-5">
          <div className="skeleton mx-auto h-5 w-full max-w-sm rounded-full" />
          <div className="mx-auto grid max-w-md grid-cols-2 gap-3">
            <div className="skeleton h-14 rounded-full" />
            <div className="skeleton h-14 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Posts the finished run. Beside "Play again", never in place of it: focus
 * lands on that button when a run ends, and the next run is what most players
 * want. A run of nothing is not offered – there is no result in it to post.
 */
function ShareRunButton({
  streak,
  beatBest,
}: {
  streak: number;
  beatBest: boolean;
}) {
  const locale = useLocale();
  const t = useT();
  const [copied, markCopied] = useTransientFlag(2000);

  if (streak === 0) return null;

  async function share() {
    const url =
      typeof window === "undefined"
        ? absoluteLocalizedUrl("/daily/higher-lower", locale)
        : `${window.location.origin}${localizeHref("/daily/higher-lower", locale)}`;
    const outcome = await shareText(
      buildHigherLowerShareText(streak, beatBest, url, locale),
    );
    if (outcome === "copied") markCopied();
    else if (outcome === "failed") {
      toast.showToast(
        t("Could not copy your result", "Výsledek se nepodařilo zkopírovat"),
        "error",
      );
    }
  }

  return (
    <button onClick={share} className="btn btn-secondary btn-lg">
      {copied ? (
        <Check className="size-[18px]" aria-hidden="true" />
      ) : (
        <Share2 className="size-[18px]" aria-hidden="true" />
      )}
      {copied
        ? t("Copied", "Zkopírováno")
        : t("Share result", "Sdílet výsledek")}
    </button>
  );
}

function FilmCard({
  film,
  rating,
  highlight = false,
  confirmed = false,
}: {
  film: DuelFilm;
  /** Null while it is still the thing being guessed. */
  rating: number | null;
  highlight?: boolean;
  /** The guess on this film was right. */
  confirmed?: boolean;
}) {
  const locale = useLocale();
  const artwork = film.backdropPath ?? film.posterPath;

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl bg-surface-2 shadow-card",
        CARD_SHAPE,
      )}
    >
      {artwork && (
        <Image
          // w780: the widest size TMDB serves for posters and backdrops alike,
          // and close to twice the width a card is drawn at.
          src={getImageUrl(artwork, "w780")}
          alt={film.title}
          fill
          className="object-cover"
        />
      )}
      <div
        className="absolute inset-0 bg-linear-to-t from-canvas via-canvas/60 to-canvas/0"
        aria-hidden="true"
      />

      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-4 sm:p-5">
        <div className="min-w-0">
          <p className="line-clamp-2 text-lg font-semibold leading-snug text-fg sm:text-xl">
            {/* Only linked once its score is out: a link is an invitation to open
                the page the answer is printed on. */}
            {rating === null ? (
              film.title
            ) : (
              <Link
                href={movieHref(film.slug)}
                prefetch={false}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-colors hover:text-accent"
              >
                {film.title}
              </Link>
            )}
          </p>
          <p className="mt-0.5 text-sm text-fg-muted tabular">{film.year ?? "—"}</p>
        </div>
        <p className="flex shrink-0 items-center gap-1.5">
          <StarIcon
            className="size-6 fill-accent text-accent lg:size-7"
            aria-hidden="true"
          />
          {/* Keyed apart, so the score mounts fresh – and pops – when revealed. */}
          {rating === null ? (
            <span
              key="hidden"
              className="heading-display text-5xl text-fg-subtle lg:text-6xl"
            >
              ?
            </span>
          ) : (
            <span
              key="score"
              className="heading-display inline-block animate-pop text-5xl text-fg tabular lg:text-6xl"
            >
              {formatScore(rating, locale)}
            </span>
          )}
        </p>
      </div>

      {/* Over the picture rather than on the frame, which the picture covers. */}
      <div
        className={cn(
          "pointer-events-none absolute inset-0 rounded-2xl ring-inset transition-shadow duration-300",
          highlight
            ? "ring-2 ring-danger/80"
            : confirmed
              ? "ring-2 ring-success/80"
              : "ring-1 ring-white/10",
        )}
        aria-hidden="true"
      />
    </div>
  );
}
