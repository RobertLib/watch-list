"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "@/i18n/Link";
import { CalendarDays, ChevronRight, Clapperboard, Info, Ticket, Tv } from "lucide-react";
import { getReleaseCalendar } from "@/lib/api";
import { AddToCalendarButton } from "@/components/AddToCalendarButton";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { useEpisodeProgress } from "@/contexts/EpisodeProgressContext";
import { episodeCode } from "@/lib/calendar-ics";
import {
  formatTitleStatus,
  groupCalendarEvents,
  type AwaitedTitle,
  type CalendarEvent,
  type CalendarSeed,
  type ReleaseCalendar,
} from "@/lib/release-calendar";
import { getImageUrl } from "@/lib/tmdb-image";
import { mediaHref } from "@/lib/routes";
import { useSettings } from "@/hooks/useSettings";
import { useLocalDay } from "@/hooks/useLocalDay";
import { todayLocal } from "@/lib/dates";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { INTL_LOCALE, type Locale } from "@/i18n/locale";
import { cn } from "@/lib/utils";
import { formatCount, formatNumber, pluralForm } from "@/i18n/format";

const EMPTY: ReleaseCalendar = {
  events: [],
  awaiting: [],
  today: "",
  checked: 0,
  eligible: 0,
};

/**
 * The release calendar for everything the visitor follows.
 *
 * Both sources are browser state, so the calendar is requested after mount and
 * the route itself stays static – the same arrangement as the recommendations
 * and the "Continue Watching" row.
 */
export function CalendarContent() {
  const locale = useLocale();
  const t = useT();
  const { watchlist, isLoading: isWatchlistLoading } = useWatchlist();
  const { shows, isLoading: isProgressLoading } = useEpisodeProgress();
  const { region } = useSettings();
  const today = useLocalDay();
  const [calendar, setCalendar] = useState<ReleaseCalendar>(EMPTY);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadedRegion, setLoadedRegion] = useState<string | null>(null);
  const [loadedDay, setLoadedDay] = useState<string | null>(null);
  // Distinct from an empty calendar, which is what this used to collapse into:
  // a visitor following twenty shows was told "Nothing scheduled" when TMDB had
  // simply not answered. On a page whose whole premise is that the list lives in
  // this browser, that reads as the list being gone.
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [loadedAttempt, setLoadedAttempt] = useState(-1);

  const retryCalendar = useCallback(() => {
    if (failed) setHasLoaded(false);
    setAttempt((n) => n + 1);
  }, [failed]);

  const isLoading = isWatchlistLoading || isProgressLoading;

  const seeds = useMemo<CalendarSeed[]>(() => {
    const bySeed = new Map<string, CalendarSeed>();

    for (const item of watchlist) {
      bySeed.set(`${item.mediaType}-${item.id}`, {
        id: item.id,
        mediaType: item.mediaType,
        title: item.title,
        posterPath: item.posterPath,
        releaseDate: item.releaseDate || null,
      });
    }

    // A show someone is part-way through counts as followed even if it was never
    // saved – it is the case most likely to have a new episode this week.
    for (const show of shows) {
      const key = `tv-${show.tvId}`;
      if (bySeed.has(key)) continue;

      bySeed.set(key, {
        id: show.tvId,
        mediaType: "tv",
        title: show.name,
        posterPath: show.posterPath,
        releaseDate: null,
      });
    }

    return [...bySeed.values()];
  }, [watchlist, shows]);
  const [loadedSeeds, setLoadedSeeds] = useState<typeof seeds | null>(null);

  useEffect(() => {
    if (isLoading || !today) return;

    // Nothing followed, so there is nothing to ask for. The spinner below keys
    // off `seeds` too, so the empty state renders without a load ever settling.
    if (seeds.length === 0) return;

    let isCurrent = true;
    const controller = new AbortController();
    // A sleeping tab may cross midnight before its timer or cleanup runs.
    const isCurrentDay = () => isCurrent && today === todayLocal();

    (async () => {
      try {
        const result = await getReleaseCalendar(seeds, controller.signal);
        if (isCurrentDay()) {
          setCalendar(result);
          setFailed(false);
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("Error loading release calendar:", error);
        if (isCurrentDay()) {
          setCalendar(EMPTY);
          setFailed(true);
        }
      } finally {
        if (isCurrentDay()) {
          setLoadedSeeds(seeds);
          setLoadedRegion(region);
          setLoadedDay(today);
          setLoadedAttempt(attempt);
          setHasLoaded(true);
        }
      }
    })();

    return () => {
      isCurrent = false;
      controller.abort();
    };
  }, [seeds, isLoading, attempt, region, today]);

  const buckets = useMemo(
    () => groupCalendarEvents(calendar.events, calendar.today, locale),
    [calendar, locale],
  );
  const failedCount = calendar.failedKeys?.length ?? 0;
  const isRefreshing = loadedAttempt !== attempt;

  useEffect(() => {
    if (
      isRefreshing || (!failed && failedCount === 0) ||
      loadedSeeds !== seeds || loadedRegion !== region || loadedDay !== today
    ) return;

    window.addEventListener("online", retryCalendar);
    return () => window.removeEventListener("online", retryCalendar);
  }, [failed, failedCount, isRefreshing, loadedSeeds, seeds, loadedRegion, region, loadedDay, today, retryCalendar]);

  if (isLoading || ((!hasLoaded || loadedRegion !== region || loadedSeeds !== seeds || loadedDay !== today) && seeds.length > 0)) {
    return <CalendarSkeleton />;
  }

  if (seeds.length === 0) return <NothingFollowed />;

  if (failed) {
    return (
      <LoadFailureNotice
        title={t("Could not load your calendar", "Kalendář se nepodařilo načíst")}
        description={t(
          "TMDB did not answer, so there are no dates to show yet. Nothing you follow is affected – it is all still saved in this browser.",
          "TMDB neodpovídá, takže zatím není co ukázat. Na tom, co sledujete, se nic nemění – vše zůstává uložené v tomto prohlížeči.",
        )}
        onRetry={retryCalendar}
        // The page around this already has its "Release Calendar" h1.
        headingLevel={2}
      />
    );
  }

  const loadNotice = failedCount > 0 ? (
    <LoadFailureNotice
      compact
      title={t("Some release dates could not be checked", "Některé termíny premiér se nepodařilo ověřit")}
      description={
        locale === "cs"
          ? `Termíny se nepodařilo načíst u ${formatCount(failedCount, locale, {
              en: ["followed title", "followed titles"],
              cs: ["sledovaného titulu", "sledovaných titulů", "sledovaných titulů"],
            })}. Některé premiéry proto mohou chybět. Zkuste to znovu a zbylé tituly se ověří.`
          : `Dates for ${failedCount} followed ${failedCount === 1 ? "title" : "titles"} could not be loaded. Some releases may be missing. Try again to check the remaining titles.`
      }
      onRetry={isRefreshing ? undefined : retryCalendar}
    />
  ) : null;
  const refreshNotice = isRefreshing ? (
    <p className="flex items-center justify-center gap-2.5 text-sm text-fg-muted" role="status">
      <span
        className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-fg/15 border-t-accent"
        aria-hidden="true"
      />
      {t("Updating release dates…", "Aktualizujeme termíny premiér…")}
    </p>
  ) : null;

  if (calendar.events.length === 0 && calendar.awaiting.length === 0) {
    // "Nothing on the horizon" is a claim about the whole list, and it is only
    // true of the part that was checked – so the shortfall is said here too.
    return (
      <div className="space-y-6">
        {failedCount === 0 && <NothingScheduled />}
        {refreshNotice}
        {loadNotice}
        <CoverageNotice calendar={calendar} />
      </div>
    );
  }

  return (
    <div className="space-y-12 sm:space-y-16">
      {refreshNotice}
      {loadNotice}
      {calendar.events.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-col gap-4 rounded-2xl bg-white/[0.03] p-4 ring-1 ring-inset ring-line sm:flex-row sm:items-center sm:justify-between sm:p-5 sm:pl-6">
            <div className="flex items-center gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                <CalendarDays className="size-5" aria-hidden="true" />
              </span>
              <p className="leading-snug text-fg-muted">
                {locale === "cs" ? (
                  <>
                    {pluralForm(calendar.events.length, locale, {
                      en: ["", ""],
                      cs: ["Chystá se", "Chystají se", "Chystá se"],
                    })}{" "}
                    {formatCount(calendar.events.length, locale, {
                      en: ["release", "releases"],
                      cs: ["premiéra", "premiéry", "premiér"],
                    })}{" "}
                    u{" "}
                    {formatCount(seeds.length, locale, {
                      en: ["title", "titles"],
                      cs: ["sledovaného titulu", "sledovaných titulů", "sledovaných titulů"],
                    })}
                    .
                  </>
                ) : (
                  <>
                    {calendar.events.length} release
                    {calendar.events.length === 1 ? "" : "s"} coming up across{" "}
                    {seeds.length} title{seeds.length === 1 ? "" : "s"} you follow.
                  </>
                )}
              </p>
            </div>
            <AddToCalendarButton events={calendar.events} />
          </div>

          {/* Below the row rather than in it: the panel it opens is full width,
              and the two buttons answer different questions – one takes the
              dates away now, the other keeps taking them. */}
        </div>
      )}

      <CoverageNotice calendar={calendar} />

      {buckets.map((bucket) => (
        <section key={bucket.id} aria-labelledby={`bucket-${bucket.id}`}>
          <h2
            id={`bucket-${bucket.id}`}
            className="section-title mb-5 flex items-center gap-3 sm:mb-6"
          >
            {bucket.label}
            {/* A count badge to the eye; "(3)" to a screen reader, as before. */}
            <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-white/[0.07] px-2 font-sans text-[0.8125rem] font-semibold tracking-normal text-fg-muted ring-1 ring-inset ring-line tabular">
              <span className="sr-only">(</span>
              {bucket.events.length}
              <span className="sr-only">)</span>
            </span>
          </h2>
          <ul className="panel divide-y divide-line overflow-hidden">
            {groupByDay(bucket.events).map((day) => (
              <li
                key={day.events[0].key}
                className="grid grid-cols-[4.25rem_minmax(0,1fr)] gap-x-2 px-2.5 py-3 sm:grid-cols-[6.5rem_minmax(0,1fr)] sm:gap-x-4 sm:px-4 sm:py-4"
              >
                <DayColumn date={day.date} today={calendar.today} />
                <ul className="space-y-1">
                  {day.events.map((event) => (
                    <li key={event.key}>
                      <EventRow event={event} />
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {calendar.awaiting.length > 0 && (
        <section aria-labelledby="awaiting-heading">
          <div className="mb-5 sm:mb-6">
            <h2 id="awaiting-heading" className="section-title">
              {t("No date announced", "Bez ohlášeného termínu")}
            </h2>
            <p className="mt-1.5 text-sm text-fg-subtle">
              {t(
                "These films and series have no release or next-episode date announced yet.",
                "Tyto filmy a seriály zatím nemají ohlášenou premiéru ani datum další epizody.",
              )}
            </p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {calendar.awaiting.map((title) => (
              <li key={`${title.mediaType ?? "tv"}-${title.id}`}>
                <AwaitingRow title={title} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** A bucket's events in runs of the same day, in the order they came. */
function groupByDay(events: CalendarEvent[]): Array<{ date: string; events: CalendarEvent[] }> {
  const days: Array<{ date: string; events: CalendarEvent[] }> = [];
  for (const event of events) {
    const last = days[days.length - 1];
    if (last && last.date === event.date) last.events.push(event);
    else days.push({ date: event.date, events: [event] });
  }
  return days;
}

/**
 * Said when the list was longer than what was checked.
 *
 * Each title is one TMDB read and the number is capped, so a long list is
 * checked in part – and the calendar used to present that part as the whole,
 * with the titles past the cap simply absent. Nothing here for a list that fit,
 * which is most of them: the notice is for the gap, not for the mechanism.
 */
const NOTE_CLASS =
  "flex items-start gap-3 rounded-2xl bg-info-soft/60 px-4 py-3.5 text-sm leading-relaxed text-fg-muted ring-1 ring-inset ring-info/20";

function CoverageNotice({ calendar }: { calendar: ReleaseCalendar }) {
  const locale = useLocale();
  const requested = calendar.checked + (calendar.failedKeys?.length ?? 0);
  const omitted = calendar.eligible - requested;
  if (omitted <= 0) return null;

  if (locale === "cs") {
    const eligible = formatCount(calendar.eligible, locale, {
      en: ["followed title", "followed titles"],
      cs: ["sledovaného titulu", "sledovaných titulů", "sledovaných titulů"],
    });
    const count = formatNumber(omitted, locale);
    // The verb and the pronoun agree with the count, so each form is a
    // sentence of its own.
    const rest = pluralForm(omitted, locale, {
      en: ["", ""],
      cs: [
        `Zbývající ${count} titul se do této kontroly nevešel a i u něj se může chystat premiéra.`,
        `Zbývající ${count} tituly se do této kontroly nevešly a i u nich se mohou chystat premiéry.`,
        `Zbývajících ${count} titulů se do této kontroly nevešlo a i u nich se mohou chystat premiéry.`,
      ],
    });

    return (
      <p className={NOTE_CLASS} role="note">
        <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
        <span>
          Kalendář zahrnuje {formatNumber(requested, locale)} z {eligible}. {rest}
        </span>
      </p>
    );
  }

  return (
    <p className={NOTE_CLASS} role="note">
      <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
      <span>
        This calendar covers {requested} of the {calendar.eligible} followed
        titles. The remaining {omitted} {omitted === 1 ? "title was" : "titles were"}{" "}
        outside this check and may also have upcoming releases.
      </span>
    </p>
  );
}

/** "in 3 days" reads better than a bare date for anything close. */
function relativeLabel(date: string, today: string, locale: Locale): string | null {
  if (!today) return null;

  const days = Math.round(
    (Date.parse(`${date}T00:00:00.000Z`) -
      Date.parse(`${today}T00:00:00.000Z`)) /
      86_400_000,
  );

  if (locale === "cs") {
    if (days <= 0) return "Dnes";
    if (days === 1) return "Zítra";
    if (days <= 30) {
      return `za ${formatCount(days, locale, { en: ["day", "days"], cs: ["den", "dny", "dní"] })}`;
    }
    return null;
  }

  if (days <= 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days <= 30) return `in ${days} days`;
  return null;
}

function formatDate(date: string, locale: Locale): string {
  return new Date(`${date}T00:00:00.000Z`).toLocaleDateString(INTL_LOCALE[locale], {
    weekday: "short",
    day: "numeric",
    // Czech abbreviates months to forms nobody writes ("srp"); the full,
    // declined name ("3. srpna") is how a date is read there.
    month: locale === "cs" ? "long" : "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * The pieces of a date for the day column – weekday, day, month and year –
 * cut from the same format as `formatDate`, so both read the same in Czech.
 */
function dateParts(date: string, locale: Locale) {
  const parts = new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    weekday: "short",
    day: "numeric",
    month: locale === "cs" ? "long" : "short",
    year: "numeric",
    timeZone: "UTC",
  }).formatToParts(new Date(`${date}T00:00:00.000Z`));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((entry) => entry.type === type)?.value ?? "";

  return {
    weekday: part("weekday"),
    day: part("day"),
    month: part("month"),
    year: part("year"),
  };
}

/** One day's date, calendar-leaf style, beside that day's releases. */
function DayColumn({ date, today }: { date: string; today: string }) {
  const locale = useLocale();
  const relative = relativeLabel(date, today, locale);
  const { weekday, day, month, year } = dateParts(date, locale);
  const isToday = today !== "" && date <= today;
  // The year only where it is not this one.
  const showYear = !today || year !== today.slice(0, 4);

  return (
    <div className="flex flex-col items-center pt-1 text-center sm:pt-1.5">
      <span className="sr-only">{formatDate(date, locale)}</span>
      <span
        aria-hidden="true"
        className={cn(
          "eyebrow text-[0.6875rem] tracking-[0.12em]",
          !isToday && "text-fg-subtle",
        )}
      >
        {weekday}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "mt-1 font-display text-[2.375rem] leading-none sm:text-[2.75rem]",
          isToday ? "text-accent" : "text-fg",
        )}
      >
        {day}
      </span>
      <span aria-hidden="true" className="mt-1 text-xs leading-tight text-fg-subtle">
        {month}
        {showYear && ` ${year}`}
      </span>
      {relative && (
        <span className="mt-2 rounded-full bg-accent-soft px-1.5 py-0.5 text-[0.625rem] font-semibold leading-tight text-accent sm:px-2 sm:text-[0.6875rem]">
          {relative}
        </span>
      )}
    </div>
  );
}

function EventRow({ event }: { event: CalendarEvent }) {
  const t = useT();
  const isEpisode = event.mediaType === "tv";
  const artwork = event.stillPath ?? event.posterPath;
  const code =
    event.seasonNumber !== null && event.episodeNumber !== null
      ? episodeCode(event.seasonNumber, event.episodeNumber)
      : null;
  const inCinemas = event.movieReleaseSource === "regional-theatrical";

  return (
    <Link
      href={mediaHref(event.mediaType, event.slug)}
      prefetch={false}
      className="group flex items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-white/[0.04] sm:gap-4 sm:p-2"
    >
      {/* Every thumbnail is 16:9, so the titles line up: an episode still
          fills it, a poster sits in it over a blurred copy of itself. */}
      <div className="relative aspect-video w-20 shrink-0 overflow-hidden rounded-lg bg-surface-2 ring-1 ring-inset ring-white/[0.06] sm:w-32">
        {artwork ? (
          event.stillPath ? (
            <Image
              src={getImageUrl(artwork, "w500")}
              alt={event.title}
              fill
              className="object-cover transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:scale-[1.05]"
            />
          ) : (
            <>
              <Image
                src={getImageUrl(artwork, "w500")}
                alt=""
                fill
                className="scale-125 object-cover opacity-40 blur-md"
              />
              <Image
                src={getImageUrl(artwork, "w500")}
                alt={event.title}
                fill
                className="object-contain drop-shadow-[0_4px_10px_rgb(0_0_0/0.6)]"
              />
            </>
          )
        ) : (
          <div className="grid h-full w-full place-items-center text-fg-subtle">
            {isEpisode ? (
              <Tv className="size-5" aria-hidden="true" />
            ) : (
              <Clapperboard className="size-5" aria-hidden="true" />
            )}
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="line-clamp-1 font-medium leading-snug text-fg transition-colors group-hover:text-accent">
          {event.title}
        </p>

        {isEpisode ? (
          <p className="mt-1 truncate text-sm text-fg-subtle">
            <span className="font-semibold text-fg-muted tabular">{code}</span>
            {event.episodeName && ` · ${event.episodeName}`}
          </p>
        ) : (
          <p className="mt-1 flex items-center gap-1.5 text-sm text-fg-subtle">
            {inCinemas ? (
              <Ticket className="size-4 shrink-0" aria-hidden="true" />
            ) : (
              <Clapperboard className="size-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {inCinemas
                ? t("In cinemas", "V kinech")
                : t("Release date", "Premiéra")}
            </span>
          </p>
        )}
      </div>

      <ChevronRight
        className="mr-1 hidden size-4 shrink-0 text-fg-subtle opacity-0 transition-[opacity,transform] duration-300 group-hover:translate-x-0.5 group-hover:opacity-100 sm:block"
        aria-hidden="true"
      />
    </Link>
  );
}

function AwaitingRow({ title }: { title: AwaitedTitle }) {
  const locale = useLocale();
  const t = useT();
  return (
    <Link
      href={mediaHref(title.mediaType ?? "tv", title.slug)}
      prefetch={false}
      className="panel group flex h-full items-center gap-3.5 p-2.5 pr-4 transition-colors hover:border-line-strong hover:bg-surface-2"
    >
      <div className="relative aspect-2/3 w-12 shrink-0 overflow-hidden rounded-lg bg-surface-2 ring-1 ring-inset ring-white/[0.06]">
        {title.posterPath ? (
          <Image
            src={getImageUrl(title.posterPath, "w185")}
            alt={title.title}
            fill
            className="object-cover"
          />
        ) : (
          <div className="grid h-full w-full place-items-center text-fg-subtle">
            {title.mediaType === "movie" ? (
              <Clapperboard className="size-4" aria-hidden="true" />
            ) : (
              <Tv className="size-4" aria-hidden="true" />
            )}
          </div>
        )}
      </div>
      <div className="min-w-0">
        <p className="line-clamp-2 text-sm font-medium leading-snug text-fg transition-colors group-hover:text-accent">
          {title.title}
        </p>
        <p className="mt-1 text-xs text-fg-subtle">
          {title.mediaType === "movie"
            ? t("No release date announced", "Premiéra zatím nebyla ohlášena")
            : formatTitleStatus(title.status, locale)}
        </p>
      </div>
    </Link>
  );
}

function EmptyState({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const t = useT();
  return (
    <div className="panel px-6 py-14 text-center sm:py-20">
      <div className="mx-auto mb-6 grid size-16 place-items-center rounded-2xl bg-surface-2 text-fg-subtle">
        <CalendarDays className="size-7" aria-hidden="true" />
      </div>
      <h2 className="text-2xl font-semibold text-fg">{title}</h2>
      <p className="mx-auto mt-3 max-w-md leading-relaxed text-fg-muted">{children}</p>
      <Link
        href="/"
        prefetch={false}
        className="btn btn-primary mt-8"
      >
        {t("Discover Content", "Procházet filmy a seriály")}
      </Link>
    </div>
  );
}

function NothingFollowed() {
  const t = useT();
  return (
    <EmptyState title={t("Nothing to schedule yet", "Zatím není co plánovat")}>
      {t(
        "Save a film or start a series and this page fills up with air dates and film releases – and hands them to your own calendar app.",
        "Uložte si film nebo začněte sledovat seriál a tahle stránka se zaplní termíny vysílání a filmovými premiérami – a předá je i do vašeho kalendáře.",
      )}
    </EmptyState>
  );
}

function NothingScheduled() {
  const t = useT();
  return (
    <EmptyState title={t("Nothing on the horizon", "Na obzoru nic není")}>
      {t(
        "No upcoming film or episode dates are listed for the titles checked. Check back for new announcements.",
        "U ověřených titulů zatím nejsou ohlášené žádné termíny filmů ani epizod. Zkuste se podívat později.",
      )}
    </EmptyState>
  );
}

/**
 * The calendar in outline: the summary row and two horizons of days. Shared
 * with the route's `loading.tsx`, so the page keeps one shape from the first
 * paint until the dates arrive. The spinner's live region announces the wait,
 * out of sight; the shapes are decoration.
 */
export function CalendarSkeleton() {
  return (
    <div>
      <LoadingSpinner className="sr-only" />
      <div className="space-y-12 sm:space-y-16" aria-hidden="true">
        <div className="flex items-center gap-4 rounded-2xl bg-white/[0.03] p-4 ring-1 ring-inset ring-line sm:p-5 sm:pl-6">
          <div className="skeleton size-11 shrink-0 rounded-xl" />
          <div className="skeleton h-4 w-80 max-w-[60%] rounded-full" />
          <div className="skeleton ml-auto hidden h-11 w-44 rounded-full sm:block" />
        </div>
        {[2, 4].map((days, section) => (
          <div key={section}>
            <div className="skeleton mb-5 h-8 w-52 rounded-xl sm:mb-6" />
            <div className="panel divide-y divide-line overflow-hidden">
              {Array.from({ length: days }).map((_, index) => (
                <div
                  key={index}
                  className="grid grid-cols-[4.25rem_minmax(0,1fr)] gap-x-2 px-2.5 py-3 sm:grid-cols-[6.5rem_minmax(0,1fr)] sm:gap-x-4 sm:px-4 sm:py-4"
                >
                  <div className="flex flex-col items-center gap-2 pt-1 sm:pt-1.5">
                    <div className="skeleton h-2.5 w-8 rounded-full" />
                    <div className="skeleton size-10 rounded-lg" />
                    <div className="skeleton h-2.5 w-10 rounded-full" />
                  </div>
                  <div className="flex items-center gap-3 p-1.5 sm:gap-4 sm:p-2">
                    <div className="skeleton aspect-video w-20 shrink-0 rounded-lg sm:w-32" />
                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div className="skeleton h-4 w-3/5 rounded-full" />
                      <div className="skeleton h-3 w-2/5 rounded-full" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
