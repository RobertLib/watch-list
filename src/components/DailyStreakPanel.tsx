"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "@/i18n/Link";
import { Flame, History, Trophy } from "lucide-react";
import {
  effectiveStreak,
  getGameStateSnapshot,
  getServerGameStateSnapshot,
  outcomeForDay,
  subscribeToGameState,
  type DayOutcome,
} from "@/lib/daily-game";
import { badgesFor, TOTAL_BADGES } from "@/lib/daily-badges";
import { formatPuzzleDay, recentDays } from "@/lib/daily-puzzle";
import { useUtcDay } from "@/hooks/useUtcDay";
import { cn } from "@/lib/utils";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount, formatNumber, pluralForm } from "@/i18n/format";
import type { Locale } from "@/i18n/locale";

// Eight weeks. Far enough back to show a run worth protecting, close enough that
// every square still means something to the person looking at it.
const CALENDAR_DAYS = 56;

// A catch-up wears its outcome's colour at a lighter step: solved or not is
// the first thing read, "on the day or later" the second.
const OUTCOME_STYLE: Record<DayOutcome, string> = {
  won: "bg-success",
  lost: "bg-danger",
  "archive-won": "bg-success/40",
  "archive-lost": "bg-danger/35",
  today: "bg-white/[0.07] ring-2 ring-inset ring-accent",
  missed: "bg-white/[0.07]",
};

const OUTCOME_LABEL: Record<Locale, Record<DayOutcome, string>> = {
  en: {
    won: "solved",
    lost: "played, not solved",
    "archive-won": "caught up later",
    "archive-lost": "caught up later, not solved",
    today: "today, not played yet",
    missed: "not played",
  },
  cs: {
    won: "vyřešeno",
    lost: "hráno, nevyřešeno",
    "archive-won": "dohnáno později",
    "archive-lost": "dohnáno později, nevyřešeno",
    today: "dnes, zatím nehráno",
    missed: "nehráno",
  },
};

/**
 * The legend, drawn from the same two maps as the squares and their tooltips so
 * the three cannot disagree. They did: the red square – a day played and lost –
 * was labelled "Missed", and the grey one – a day really missed – "Never played",
 * which in a panel about streaks read a lost day as a skipped one.
 */
const LEGEND_OUTCOMES: DayOutcome[] = [
  "won",
  "lost",
  "archive-won",
  "archive-lost",
  "missed",
];

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * The grid in words, for the one element a screen reader reads out.
 *
 * Counted over the squares actually drawn. It used to name "the last 56 days"
 * and then report lifetime totals, which stop agreeing with the grid as soon as
 * anyone has played for longer than eight weeks.
 */
function describeCalendar(
  outcomes: DayOutcome[],
  locale: Locale = "en",
): string {
  const count = (...kinds: DayOutcome[]) =>
    outcomes.filter((outcome) => kinds.includes(outcome)).length;
  const days = outcomes.length;

  if (locale === "cs") {
    // Each count after its word, so none of them has to agree with a noun.
    const last = pluralForm(days, locale, {
      en: ["", ""],
      cs: ["poslední", "poslední", "posledních"],
    });
    const span = formatCount(days, locale, {
      en: ["day", "days"],
      cs: ["den", "dny", "dní"],
    });
    return (
      `Výsledky denních hádanek za ${last} ${span}: ` +
      `vyřešeno ${count("won")}, nevyřešeno ${count("lost")}, ` +
      `dohnáno později ${count("archive-won")}, ` +
      `dohnáno, ale nevyřešeno ${count("archive-lost")}, ` +
      `nehráno ${count("missed", "today")}.`
    );
  }

  return (
    `Daily puzzle results for the last ${days} day${days === 1 ? "" : "s"}: ` +
    `${count("won")} solved, ${count("lost")} not solved, ` +
    `${count("archive-won")} caught up later, ` +
    `${count("archive-lost")} caught up but not solved, ` +
    `${count("missed", "today")} not played.`
  );
}

/**
 * The record behind the streak: which days went how, and what has been earned.
 *
 * A single number ("4 day streak") says nothing about what is at stake tomorrow.
 * A grid does – the run is visible, the gaps are visible, and so is the fact that
 * a gap can be filled in from the archive.
 */
export function DailyStreakPanel() {
  const locale = useLocale();
  const t = useT();
  const state = useSyncExternalStore(
    subscribeToGameState,
    getGameStateSnapshot,
    getServerGameStateSnapshot,
  );

  const today = useUtcDay();
  const days = useMemo(
    // Oldest first, so the grid reads left to right and today lands last.
    () => recentDays(today, CALENDAR_DAYS).reverse(),
    [today],
  );

  const outcomes = days.map((day) => outcomeForDay(state, day, today));
  const badges = useMemo(() => badgesFor(state, locale), [state, locale]);
  const earned = badges.filter((badge) => badge.earned);
  const streak = effectiveStreak(state, today);
  const winRate =
    state.played > 0 ? Math.round((state.won / state.played) * 100) : 0;

  // Nothing played and nothing earned – an empty grid and nine grey badges is a
  // worse first impression than no panel at all.
  if (state.played === 0 && Object.keys(state.archive).length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="daily-record-heading"
      className="panel p-5 sm:p-6 lg:p-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <h2 id="daily-record-heading" className="section-title">
          {t("Your record", "Vaše statistiky")}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          {streak > 0 && (
            <span className="tag h-7 gap-1.5 bg-accent-soft px-2.5 text-xs text-accent tabular">
              <Flame className="size-3.5" aria-hidden="true" />
              {streak}
            </span>
          )}
          {state.bestStreak > 0 && (
            <span className="tag h-7 gap-1.5 px-2.5 text-xs tabular">
              <Trophy className="size-3.5 text-fg-subtle" aria-hidden="true" />
              {t("best", "rekord")} {formatNumber(state.bestStreak, locale)}
            </span>
          )}
          <span className="px-1 text-sm text-fg-subtle tabular">
            {locale === "cs" ? (
              <>
                odehráno {formatNumber(state.played, locale)} · vyřešeno{" "}
                {formatNumber(winRate, locale)} %
              </>
            ) : (
              <>
                {state.played} played · {winRate}% solved
              </>
            )}
          </span>
        </div>
      </div>

      <div className="mt-6 grid gap-8 sm:mt-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-12">
        <div>
          <div
            className="grid w-max grid-flow-col grid-rows-7 gap-1.5"
            role="img"
            aria-label={describeCalendar(outcomes, locale)}
          >
            {days.map((day, index) => {
              const outcome = outcomes[index];
              return (
                <span
                  key={day}
                  title={`${formatPuzzleDay(day, locale)} – ${OUTCOME_LABEL[locale][outcome]}`}
                  className={cn(
                    "size-4 rounded-[4px] sm:size-[1.125rem]",
                    OUTCOME_STYLE[outcome],
                  )}
                />
              );
            })}
          </div>

          <div className="mt-4 flex max-w-sm flex-wrap items-center gap-x-4 gap-y-2 text-xs text-fg-subtle">
            {LEGEND_OUTCOMES.map((outcome) => (
              <Legend
                key={outcome}
                className={OUTCOME_STYLE[outcome]}
                label={capitalize(OUTCOME_LABEL[locale][outcome])}
              />
            ))}
          </div>
        </div>

        <div className="min-w-0">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-fg">
              {t("Badges", "Odznaky")}{" "}
              <span className="font-normal text-fg-subtle tabular">
                {earned.length}/{TOTAL_BADGES}
              </span>
            </h3>
            <Link
              href="/daily/archive"
              prefetch={false}
              className="btn btn-ghost btn-sm -mr-2 h-10"
            >
              <History className="size-4" aria-hidden="true" />
              {t("Archive", "Archiv")}
            </Link>
          </div>

          <ul className="grid gap-2 min-[30rem]:grid-cols-2 xl:grid-cols-3">
            {badges.map((badge) => (
              <li
                key={badge.id}
                className={cn(
                  "flex items-start gap-3 rounded-xl p-3 ring-1 ring-inset",
                  badge.earned
                    ? "bg-accent-soft ring-accent/25"
                    : "bg-white/[0.03] ring-line",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-lg text-lg",
                    badge.earned ? "bg-accent/15" : "bg-white/[0.05]",
                  )}
                >
                  <span className={cn(!badge.earned && "opacity-40 grayscale")}>
                    {badge.emoji}
                  </span>
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      "truncate text-[0.8125rem] font-semibold",
                      badge.earned ? "text-fg" : "text-fg-muted",
                    )}
                  >
                    {badge.label}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-fg-subtle tabular">
                    {badge.earned
                      ? badge.description
                      : badge.progress
                        ? `${badge.progress.current}/${badge.progress.target}`
                        : badge.description}
                  </p>
                  {!badge.earned && badge.progress && (
                    <div
                      className="mt-2 h-1 overflow-hidden rounded-full bg-white/10"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{
                          width: `${Math.min(100, (badge.progress.current / badge.progress.target) * 100)}%`,
                        }}
                      />
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn("size-2.5 rounded-[3px]", className)} aria-hidden="true" />
      {label}
    </span>
  );
}
