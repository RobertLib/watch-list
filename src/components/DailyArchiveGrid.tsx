"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "@/i18n/Link";
import { Check, Circle, History, X } from "lucide-react";
import { useHydrated } from "@/hooks/useHydrated";
import { useUtcDay } from "@/hooks/useUtcDay";
import {
  archiveBoardFor,
  getGameStateSnapshot,
  getServerGameStateSnapshot,
  outcomeForDay,
  subscribeToGameState,
  type DailyGameState,
  type DayOutcome,
} from "@/lib/daily-game";
import {
  formatPuzzleDay,
  puzzleNumberForDay,
  recentDays,
} from "@/lib/daily-puzzle";
import { cn } from "@/lib/utils";
import { dailyHref } from "@/lib/routes";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount, formatNumber } from "@/i18n/format";
import { INTL_LOCALE, type Locale } from "@/i18n/locale";

/**
 * "November 2026" / "Listopad 2026" for a `YYYY-MM-DD` day, read as the UTC
 * calendar day it names.
 */
const MONTH_FORMAT: Record<Locale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }),
  cs: new Intl.DateTimeFormat(INTL_LOCALE.cs, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }),
};

function monthLabel(month: string, locale: Locale): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const label = MONTH_FORMAT[locale].format(Date.UTC(year, monthNumber - 1, 1));
  // Czech months are lower case ("listopad 2026"); this one is a heading.
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/**
 * Every day from `today` back to the first puzzle, newest first, in calendar
 * months – so the archive can hold every puzzle that has run without becoming
 * one undivided wall of cards.
 */
function archiveMonths(today: string): { month: string; days: string[] }[] {
  const months: { month: string; days: string[] }[] = [];
  for (const day of recentDays(today, puzzleNumberForDay(today))) {
    const month = day.slice(0, 7);
    const current = months[months.length - 1];
    if (current?.month === month) current.days.push(day);
    else months.push({ month, days: [day] });
  }
  return months;
}

/**
 * Every puzzle that has run, and how it went.
 *
 * The point is the gaps. A streak that broke on Tuesday is the most common reason
 * someone stops playing altogether – seeing that Tuesday is still there, one
 * click away, is what turns a lapse back into a habit.
 */
export function DailyArchiveGrid() {
  const locale = useLocale();
  const isHydrated = useHydrated();
  const state = useSyncExternalStore(
    subscribeToGameState,
    getGameStateSnapshot,
    getServerGameStateSnapshot,
  );

  const today = useUtcDay();
  const months = useMemo(() => archiveMonths(today), [today]);
  const days = useMemo(() => months.flatMap((group) => group.days), [months]);

  const unplayed = days.filter(
    (day) => outcomeForDay(state, day, today) === "missed",
  ).length;

  // The export's build day can differ from the day this page is opened. Keep
  // the prerender and first client render alike until the browser takes over.
  if (!isHydrated) return <ArchiveSkeleton />;

  return (
    <div className="space-y-10 sm:space-y-12">
      <p className="max-w-2xl text-fg-muted">
        {locale === "cs" ? (
          <>
            Zatím{" "}
            {formatCount(days.length, locale, {
              en: ["puzzle", "puzzles"],
              cs: ["hádanka", "hádanky", "hádanek"],
            })}
            {unplayed > 0 && (
              <>
                {" · "}
                <span className="font-semibold text-accent">
                  {formatNumber(unplayed, locale)} z nich jste nehráli
                </span>
              </>
            )}
            . Dohnaná hádanka se počítá do odznaku za archiv, do série ale nikdy.
          </>
        ) : (
          <>
            {days.length} puzzle{days.length === 1 ? "" : "s"} so far
            {unplayed > 0 && (
              <>
                {" · "}
                <span className="font-semibold text-accent">{unplayed} you have not played</span>
              </>
            )}
            . Catching one up counts towards your archive badge, but never towards the
            streak.
          </>
        )}
      </p>

      {months.map(({ month, days: monthDays }) => (
        <section key={month} aria-labelledby={`archive-${month}`}>
          <h2
            id={`archive-${month}`}
            className="section-title mb-4 sm:mb-5"
          >
            {monthLabel(month, locale)}
          </h2>
          <ul className={ARCHIVE_GRID}>
            {monthDays.map((day) => (
              <li key={day}>
                <ArchiveCard day={day} today={today} state={state} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

// Fluid columns rather than seven: the days run newest first, so a row of
// seven would only look like a week without being one.
const ARCHIVE_GRID =
  "grid grid-cols-2 gap-2.5 min-[30rem]:grid-cols-3 sm:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] sm:gap-3";

/** The archive's shape while it waits for the browser to say what day it is. */
function ArchiveSkeleton() {
  const t = useT();

  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{t("Loading...", "Načítání…")}</span>
      <div className="space-y-10 sm:space-y-12" aria-hidden="true">
        <div className="skeleton h-5 w-full max-w-xl rounded-full" />
        <div>
          <div className="skeleton mb-4 h-8 w-48 rounded-lg sm:mb-5" />
          <div className={ARCHIVE_GRID}>
            {Array.from({ length: 12 }).map((_, index) => (
              <div key={index} className="skeleton h-[6.5rem] rounded-2xl" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const OUTCOME_TEXT: Record<Locale, Record<DayOutcome, string>> = {
  en: {
    won: "Solved",
    lost: "Not solved",
    "archive-won": "Caught up",
    "archive-lost": "Caught up, not solved",
    today: "Today",
    missed: "Not played",
  },
  cs: {
    won: "Vyřešeno",
    lost: "Nevyřešeno",
    "archive-won": "Dohnáno",
    "archive-lost": "Dohnáno, nevyřešeno",
    today: "Dnes",
    missed: "Nehráno",
  },
};

function ArchiveCard({
  day,
  today,
  state,
}: {
  day: string;
  today: string;
  state: DailyGameState;
}) {
  const locale = useLocale();
  const t = useT();
  const outcome = outcomeForDay(state, day, today);
  const isToday = day === today;
  // A day in progress from the archive is neither finished nor untouched, and the
  // card should say "resume" rather than either. That includes a live board the
  // day ended on before it was finished, which the archive continues even
  // before the next live guess moves it there.
  const pastBoard = isToday ? null : archiveBoardFor(state, day);
  const inProgress =
    pastBoard?.status === "playing" && pastBoard.guesses.length > 0;

  // The card's colours, by how its day went. A catch-up wears its outcome at
  // a lighter step with a dashed edge: "solved or not" reads first, "on the
  // day or later" second.
  const tone = inProgress
    ? "border-warning/30 bg-warning-soft hover:border-warning/50"
    : outcome === "won"
      ? "border-success/30 bg-success-soft hover:border-success/50"
      : outcome === "lost"
        ? "border-danger/25 bg-danger-soft hover:border-danger/45"
        : outcome === "archive-won"
          ? "border-dashed border-success/35 bg-success/[0.06] hover:border-success/55"
          : outcome === "archive-lost"
            ? "border-dashed border-danger/30 bg-danger/[0.05] hover:border-danger/50"
            : outcome === "today"
              ? "border-accent/40 bg-accent-soft hover:border-accent/60"
              : "border-line bg-surface hover:border-line-strong hover:bg-surface-2";
  const badge = inProgress
    ? "bg-warning/15 text-warning"
    : outcome === "won"
      ? "bg-success text-canvas"
      : outcome === "lost"
        ? "bg-danger text-canvas"
        : outcome === "archive-won"
          ? "bg-success/15 text-success"
          : outcome === "archive-lost"
            ? "bg-danger/15 text-danger"
            : outcome === "today"
              ? "bg-accent text-accent-ink"
              : "bg-white/[0.06] text-fg-subtle";

  return (
    <Link
      href={dailyHref(isToday ? undefined : day)}
      prefetch={false}
      className={cn(
        "group flex h-full min-h-[6.5rem] flex-col justify-between gap-3 rounded-2xl border p-3.5 transition-[border-color,background-color,translate] duration-200 hover:-translate-y-0.5 active:translate-y-0",
        tone,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-display text-[1.75rem] leading-none text-fg tabular">
          #{puzzleNumberForDay(day)}
        </p>
        <span
          className={cn(
            "grid size-7 shrink-0 place-items-center rounded-full",
            badge,
          )}
        >
          {outcome === "won" || outcome === "archive-won" ? (
            <Check className="size-3.5" strokeWidth={2.75} aria-hidden="true" />
          ) : outcome === "lost" || outcome === "archive-lost" ? (
            <X className="size-3.5" strokeWidth={2.75} aria-hidden="true" />
          ) : outcome === "today" ? (
            <Circle className="size-3 fill-current" aria-hidden="true" />
          ) : (
            <History className="size-3.5" aria-hidden="true" />
          )}
        </span>
      </div>

      <p className="text-xs leading-snug text-fg-muted">
        {formatPuzzleDay(day, locale)} ·{" "}
        {inProgress ? t("In progress", "Rozehráno") : OUTCOME_TEXT[locale][outcome]}
      </p>
    </Link>
  );
}
