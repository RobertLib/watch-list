"use client";

import { useSyncExternalStore } from "react";
import Link from "@/i18n/Link";
import { ArrowRight, Flame, Puzzle } from "lucide-react";
import { useHydrated } from "@/hooks/useHydrated";
import { useUtcDay } from "@/hooks/useUtcDay";
import {
  effectiveStreak,
  getGameStateSnapshot,
  getServerGameStateSnapshot,
  subscribeToGameState,
} from "@/lib/daily-game";
import { MAX_GUESSES, puzzleNumberForDay } from "@/lib/daily-puzzle";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount, pluralForm } from "@/i18n/format";
import { cn } from "@/lib/utils";

/**
 * Home-page card for the daily puzzle.
 *
 * This is the return hook: a streak someone does not want to break is a reason to
 * open the site tomorrow that no amount of browsing surface provides. Which is
 * why the card leads with the streak once there is one.
 */
export function DailyGameTeaser() {
  const locale = useLocale();
  const t = useT();
  const isHydrated = useHydrated();
  const day = useUtcDay();
  // Read straight from the store rather than copied into local state: the card
  // then updates the moment the puzzle is solved, including in another tab.
  const state = useSyncExternalStore(
    subscribeToGameState,
    getGameStateSnapshot,
    getServerGameStateSnapshot,
  );

  const streak = isHydrated ? effectiveStreak(state, day) : 0;
  const board = isHydrated && state.today?.day === day ? state.today : null;
  const playedToday = board !== null && board.status !== "playing";
  const left = board ? MAX_GUESSES - board.guesses.length : MAX_GUESSES;

  return (
    <Link
      href="/daily"
      prefetch={false}
      className="panel group relative isolate grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 overflow-hidden p-4 transition-[border-color,background-color] duration-300 hover:border-line-strong hover:bg-surface-2 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-5 sm:p-5 sm:pr-6"
    >
      {/* A warm glow behind the tile that brightens on hover. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 top-1/2 -z-10 size-56 -translate-y-1/2 rounded-full bg-accent/[0.12] opacity-60 blur-3xl transition-opacity duration-500 group-hover:opacity-100"
      />

      <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent ring-1 ring-inset ring-accent/25 transition-transform duration-500 ease-[var(--ease-spring)] group-hover:-rotate-6 group-hover:scale-105 sm:size-14">
        <Puzzle className="size-6" aria-hidden="true" />
      </div>

      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-semibold text-fg">
          <span className="transition-colors group-hover:text-accent">
            {t("Daily Film Puzzle", "Denní filmová hádanka")}
          </span>
          {isHydrated && (
            <span className="tag tabular font-semibold">
              {" "}
              #{puzzleNumberForDay(day)}
            </span>
          )}
        </p>
        <p className="mt-1 text-sm leading-snug text-fg-muted">
          {playedToday
            ? board?.status === "won"
              ? t(
                  `Solved today in ${board.guesses.length}/${MAX_GUESSES}. Come back tomorrow.`,
                  `Dnes vyřešeno – ${board.guesses.length}/${MAX_GUESSES}. Přijďte zase zítra.`,
                )
              : t(
                  "Today's puzzle beat you. There is another one tomorrow.",
                  "Dnešní hádanka vás porazila. Zítra máte další šanci.",
                )
            : board && board.guesses.length > 0
              ? t(
                  `${left} guesses left on today's puzzle.`,
                  `V dnešní hádance vám ${pluralForm(left, locale, {
                    en: ["", ""],
                    cs: ["zbývá", "zbývají", "zbývá"],
                  })} ${formatCount(left, locale, {
                    en: ["guess", "guesses"],
                    cs: ["pokus", "pokusy", "pokusů"],
                  })}.`,
                )
              : t(
                  "Guess the film from a blurred still. Six guesses.",
                  "Uhodněte film podle rozmazaného záběru. Máte šest pokusů.",
                )}
        </p>
      </div>

      <div className="col-start-2 flex items-center gap-3 sm:col-start-auto">
        {/* Today's board at a glance: one pip per guess, the winning one green. */}
        <div className="mr-2 hidden items-center gap-1 lg:flex" aria-hidden="true">
          {Array.from({ length: MAX_GUESSES }).map((_, index) => {
            const used = board !== null && index < board.guesses.length;
            const winning =
              used && board?.status === "won" && index === board.guesses.length - 1;
            return (
              <span
                key={index}
                className={cn(
                  "size-2.5 rounded-[3px] transition-colors",
                  winning
                    ? "bg-success"
                    : used
                      ? "bg-fg-subtle"
                      : "bg-white/[0.09] ring-1 ring-inset ring-line",
                )}
              />
            );
          })}
        </div>

        {streak > 0 && (
          <span className="tag h-8 shrink-0 gap-1.5 rounded-full bg-accent-soft px-3 text-[0.8125rem] text-accent tabular">
            <Flame className="size-4" aria-hidden="true" />
            {streak}
          </span>
        )}

        <span className="btn btn-secondary btn-sm h-10 shrink-0 px-4 transition-[background-color] group-hover:bg-white/[0.14]">
          {playedToday
            ? t("See result", "Zobrazit výsledek")
            : board
              ? t("Continue", "Pokračovat")
              : t("Play", "Hrát")}
          <ArrowRight
            className="size-4 transition-transform duration-300 ease-[var(--ease-out-expo)] group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </div>
    </Link>
  );
}
