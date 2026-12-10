"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "@/i18n/Link";
import {
  Clock,
  Dices,
  Film,
  SlidersHorizontal,
  Sparkles,
  Tv,
} from "lucide-react";
import { StarIcon } from "@/components/icons";
import { getTonightShortlist } from "@/lib/api";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { WatchedButton } from "@/components/WatchedButton";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { useSettingsKey } from "@/hooks/useSettings";
import { useLocalDay } from "@/hooks/useLocalDay";
import { todayLocal } from "@/lib/dates";
import {
  availableGenres,
  DEFAULT_FILTERS,
  filterCandidates,
  formatRuntime,
  knownReleaseDate,
  pickOne,
  reasonFor,
  RUNTIME_BANDS,
  type TonightCandidate,
  type TonightFilters,
} from "@/lib/tonight";
import { TonightCandidatesLoadError } from "@/lib/tonight-data";
import type { AvailabilityRef } from "@/lib/watchlist-availability";
import { getImageUrl } from "@/lib/tmdb-image";
import { mediaItemKey } from "@/lib/utils";
import type { MediaItem } from "@/types/tmdb";
import { mediaHref } from "@/lib/routes";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { INTL_LOCALE } from "@/i18n/locale";
import { formatCount, formatNumber, pluralForm, type PluralForms, formatRating } from "@/i18n/format";

/** "title" in the genitive Czech puts after "u" and "z": u 1 titulu, u 5 titulů. */
const TITLES_GENITIVE: PluralForms = {
  en: ["title", "titles"],
  cs: ["titulu", "titulů", "titulů"],
};

/**
 * One title, chosen for the evening in front of you.
 *
 * The watchlist is a list of intentions; this is the thing that turns one of them
 * into tonight. Two constraints do most of the work – how long you have and what
 * you can actually play – and the rest is refusing to show a grid, because a grid
 * is what the person was already stuck in.
 */
export function TonightPicker() {
  const locale = useLocale();
  const t = useT();
  const { watchlist, isLoading: isWatchlistLoading } = useWatchlist();
  const settingsKey = useSettingsKey();
  const day = useLocalDay();

  const [candidates, setCandidates] = useState<TonightCandidate[]>([]);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadedSettingsKey, setLoadedSettingsKey] = useState<string | null>(null);
  const [loadedDay, setLoadedDay] = useState<string | null>(null);
  // Kept apart from an empty shortlist. A failed request used to land on
  // "Nothing matches" with a button that resets the filters – an answer to a
  // question nobody asked, since the filters were never the problem.
  const [failed, setFailed] = useState(false);
  const [failedRefs, setFailedRefs] = useState<AvailabilityRef[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [filters, setFilters] = useState<TonightFilters>(DEFAULT_FILTERS);
  const [pick, setPick] = useState<TonightCandidate | null>(null);
  // Bumped by the spin button. Re-picking is a derivation of this plus the
  // filters, which keeps "spin" and "change a filter" on one code path.
  const [spin, setSpin] = useState(0);

  const refs = useMemo(
    () =>
      watchlist.map((item) => ({ id: item.id, mediaType: item.mediaType })),
    [watchlist],
  );
  const [loadedRefs, setLoadedRefs] = useState<typeof refs | null>(null);

  useEffect(() => {
    if (isWatchlistLoading || !day) return;

    // Nothing saved, so there is no shortlist to build. The spinner below keys
    // off the same emptiness, so the empty state renders without a load
    // settling.
    if (refs.length === 0) return;

    let isCurrent = true;
    const controller = new AbortController();
    const isCurrentDay = () => isCurrent && day === todayLocal();

    (async () => {
      try {
        const shortlist = await getTonightShortlist(refs, controller.signal);
        if (isCurrentDay()) {
          setCandidates(shortlist);
          setFailed(false);
          setFailedRefs([]);
        }
      } catch (error) {
        if (!isCurrentDay() || controller.signal.aborted) return;
        console.error("Error loading the tonight shortlist:", error);
        if (error instanceof TonightCandidatesLoadError) {
          setCandidates(error.candidates);
          setFailedRefs(error.failedRefs);
          setFailed(false);
        } else {
          setCandidates([]);
          setFailedRefs([]);
          setFailed(true);
        }
      } finally {
        if (isCurrentDay()) {
          setLoadedRefs(refs);
          setLoadedSettingsKey(settingsKey);
          setLoadedDay(day);
          setHasLoaded(true);
        }
      }
    })();

    return () => {
      isCurrent = false;
      controller.abort();
    };
  }, [refs, isWatchlistLoading, attempt, settingsKey, day]);

  // A saved title's facts do not depend on the rest of the list. While the
  // shortlist refreshes after an edit, the titles still saved keep what was
  // already resolved for them and a removed one leaves at once – rather than
  // the page blanking to a spinner because one title came off the list.
  const savedKeys = useMemo(
    () => new Set(refs.map((ref) => mediaItemKey(ref.id, ref.mediaType))),
    [refs],
  );
  const lookedUpKeys = useMemo(
    () => new Set((loadedRefs ?? []).map((ref) => mediaItemKey(ref.id, ref.mediaType))),
    [loadedRefs],
  );
  const isCurrentLookup = loadedRefs === refs;
  const savedCandidates = useMemo(
    () => isCurrentLookup ? candidates : candidates.filter((candidate) =>
      savedKeys.has(mediaItemKey(candidate.id, candidate.mediaType))),
    [isCurrentLookup, candidates, savedKeys],
  );
  const savedFailedRefs = useMemo(
    () => isCurrentLookup ? failedRefs : failedRefs.filter((ref) =>
      savedKeys.has(mediaItemKey(ref.id, ref.mediaType))),
    [isCurrentLookup, failedRefs, savedKeys],
  );
  // Newly saved titles have nothing resolved yet; until they do, an empty
  // pool proves nothing.
  const awaitingCount = isCurrentLookup
    ? 0
    : refs.filter((ref) => !lookedUpKeys.has(mediaItemKey(ref.id, ref.mediaType))).length;

  const matching = useMemo(
    () => filterCandidates(savedCandidates, filters),
    [savedCandidates, filters],
  );

  // Unknown availability is a failed lookup, not evidence that a title is
  // unavailable. Keep verified picks usable, but offer a retry for titles that
  // otherwise fit rather than blaming the visitor's filters.
  const uncheckedCount = filters.readyOnly
    ? filterCandidates(savedCandidates, { ...filters, readyOnly: false })
        .filter((candidate) => candidate.availability === "unknown").length
    : 0;
  // An unresolved title's media type is known, but its runtime and genres are
  // not. It can still fit every other filter, so it cannot prove an empty pool.
  const unresolvedMatchingCount = savedFailedRefs.filter((ref) =>
    filters.type === "all" || ref.mediaType === filters.type,
  ).length;

  const retryLoad = () => {
    setHasLoaded(false);
    setAttempt((n) => n + 1);
  };

  const genres = useMemo(() => {
    const available = availableGenres(savedCandidates);
    // Keep the selected genre visible when its titles fail during a retry.
    if (filters.genre && !available.includes(filters.genre)) available.push(filters.genre);
    return available.sort((a, b) => a.localeCompare(b, INTL_LOCALE[locale]));
  }, [savedCandidates, filters.genre, locale]);

  // The pick the visitor marked watched from its own card. Marking it takes it
  // off the watchlist, which used to blank the page and draw a different title
  // at random; it stays on screen instead, showing its new state, until the
  // visitor asks for something else. Held for the settings and day it was
  // looked up under, which are what its availability and eligibility describe.
  const [held, setHeld] = useState<{ key: string; settingsKey: string; day: string } | null>(null);
  const heldKey = held && held.settingsKey === settingsKey && held.day === day
    ? held.key
    : null;

  // Drawn when the visitor spins or changes a filter, and only then. The pick is
  // random, so drawing it on every render would give a different answer each
  // time, including on renders nobody asked for. A refreshed pool – a list
  // edit, a retry – keeps the title on screen while it still fits, updated to
  // its fresh details, and draws only when it no longer does.
  const [pickedFor, setPickedFor] = useState<{
    matching: typeof matching;
    filters: TonightFilters;
    spin: number;
  } | null>(null);

  if (
    pickedFor?.matching !== matching ||
    pickedFor.filters !== filters ||
    pickedFor.spin !== spin
  ) {
    const redraw = !pickedFor || pickedFor.filters !== filters || pickedFor.spin !== spin;
    setPickedFor({ matching, filters, spin });
    if (redraw && held) setHeld(null);
    setPick((current) => {
      const currentKey = current ? mediaItemKey(current.id, current.mediaType) : null;
      if (!redraw && currentKey) {
        const refreshed = matching.find((candidate) =>
          mediaItemKey(candidate.id, candidate.mediaType) === currentKey);
        if (refreshed) return refreshed;
        if (currentKey === heldKey) return current;
      }

      // Never the title already on screen – "something else" that returns the
      // same film reads as a broken button. `pickOne` allows the repeat back
      // when it is the only thing that fits.
      return pickOne(matching, currentKey, Math.random);
    });
  }

  const shownPick = pick && (
    matching.includes(pick) ||
    mediaItemKey(pick.id, pick.mediaType) === heldKey
  ) ? pick : null;

  // A pick belongs to the settings and day used for its lookup: the region and
  // platforms decide its availability, and the day its eligibility. Hide it
  // immediately when either changes, including updates from another tab – and
  // while newly saved titles are looked up with nothing yet to show beside them.
  if (
    isWatchlistLoading ||
    (refs.length > 0 && (
      !hasLoaded ||
      loadedSettingsKey !== settingsKey ||
      loadedDay !== day ||
      (awaitingCount > 0 && savedCandidates.length === 0 &&
        savedFailedRefs.length === 0 && !shownPick)
    ))
  ) {
    return <TonightSkeleton />;
  }

  if (watchlist.length === 0 && !shownPick) return <NothingSaved />;

  if (failed) {
    return (
      <LoadFailureNotice
        title={t("Could not pick anything tonight", "Na dnešní večer se nepodařilo nic vybrat")}
        description={t(
          "TMDB did not answer, so there was nothing to choose between. Your watchlist is untouched – it is saved in this browser, not there.",
          "TMDB neodpovídá, takže nebylo z čeho vybírat. Váš seznam zůstal beze změny – je uložený v tomto prohlížeči, ne tam.",
        )}
        onRetry={retryLoad}
        // The page around this already has its "Tonight" h1.
        headingLevel={2}
      />
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <Filters
        filters={filters}
        onChange={setFilters}
        genres={genres}
        matching={matching.length}
        total={refs.length}
        unchecked={uncheckedCount}
        unresolved={savedFailedRefs.length}
      />

      {awaitingCount > 0 && (
        <p className="flex items-center gap-2.5 text-sm text-fg-muted" role="status">
          <span
            className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-fg/15 border-t-accent"
            aria-hidden="true"
          />
          {locale === "cs"
            ? `Ověřujeme ${formatCount(awaitingCount, locale, {
                en: ["title", "titles"],
                cs: ["nově uložený titul", "nově uložené tituly", "nově uložených titulů"],
              })}…`
            : `Checking ${awaitingCount} newly saved ${awaitingCount === 1 ? "title" : "titles"}…`}
        </p>
      )}

      {shownPick && (
        <PickCard
          pick={shownPick}
          savedReleaseDate={watchlist.find((item) =>
            item.id === shownPick.id && item.mediaType === shownPick.mediaType,
          )?.releaseDate ?? ""}
          filters={filters}
          onSpin={() => setSpin(spin + 1)}
          onMarkWatched={() => setHeld({
            key: mediaItemKey(shownPick.id, shownPick.mediaType),
            settingsKey,
            day,
          })}
        />
      )}

      {(savedFailedRefs.length > 0 || uncheckedCount > 0) && (
        <LoadFailureNotice
          title={savedFailedRefs.length > 0
            ? t("Some title details could not be loaded", "Podrobnosti o některých titulech se nepodařilo načíst")
            : t("Could not check streaming availability", "Dostupnost na streamovacích službách se nepodařilo ověřit")}
          description={locale === "cs"
            ? czechFailureDescription(savedFailedRefs.length, uncheckedCount)
            : savedFailedRefs.length > 0
              ? `Details could not be loaded for ${savedFailedRefs.length} saved ${savedFailedRefs.length === 1 ? "title" : "titles"}. Verified picks remain available.${uncheckedCount > 0 ? ` Streaming availability also could not be checked for ${uncheckedCount} ${uncheckedCount === 1 ? "title" : "titles"} that otherwise fit your filters.` : ""} Try again to check the remaining titles.`
              : `Availability could not be checked for ${uncheckedCount} saved ${uncheckedCount === 1 ? "title" : "titles"} that otherwise fit your filters. Try again to see what you can play now.`}
          onRetry={retryLoad}
          compact
        />
      )}

      {!shownPick && awaitingCount === 0 && uncheckedCount === 0 && unresolvedMatchingCount === 0 && (
        <NothingMatches onReset={() => setFilters(DEFAULT_FILTERS)} />
      )}
    </div>
  );
}

/**
 * The failure notice's text in Czech, where the relative clause agrees with the
 * count ("1 titulu, který odpovídá" / "2 titulů, které odpovídají") – a sentence
 * per form rather than English's one template.
 */
function czechFailureDescription(failed: number, unchecked: number): string {
  const fitting = (count: number) =>
    `${formatNumber(count, "cs")} ${pluralForm(count, "cs", {
      en: ["", ""],
      cs: [
        "titulu, který jinak odpovídá vašim filtrům,",
        "titulů, které jinak odpovídají vašim filtrům,",
        "titulů, které jinak odpovídají vašim filtrům,",
      ],
    })}`;

  if (failed > 0) {
    const saved = formatCount(failed, "cs", {
      en: ["title", "titles"],
      cs: ["uloženého titulu", "uložených titulů", "uložených titulů"],
    });
    const alsoUnchecked = unchecked > 0
      ? ` U ${fitting(unchecked)} se navíc nepodařilo ověřit dostupnost na streamovacích službách.`
      : "";
    return `Podrobnosti se nepodařilo načíst u ${saved}. Ověřené tipy zůstávají k dispozici.${alsoUnchecked} Zkuste to znovu a zbylé tituly se ověří.`;
  }

  return `U ${fitting(unchecked)} se nepodařilo ověřit dostupnost. Zkuste to znovu a uvidíte, co si můžete pustit hned teď.`;
}

function Filters({
  filters,
  onChange,
  genres,
  matching,
  total,
  unchecked,
  unresolved,
}: {
  filters: TonightFilters;
  onChange: (filters: TonightFilters) => void;
  genres: string[];
  matching: number;
  total: number;
  unchecked: number;
  unresolved: number;
}) {
  const locale = useLocale();
  const t = useT();
  return (
    <div className="panel p-5 shadow-[var(--shadow-card)] sm:p-7">
      <div className="space-y-7">
        <div>
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-fg">
            <Clock className="size-4 text-fg-subtle" aria-hidden="true" />
            {t("How long have you got?", "Kolik máte času?")}
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            {RUNTIME_BANDS.map((band) => (
              <Chip
                key={band.id}
                active={filters.runtime === band.id}
                onClick={() => onChange({ ...filters, runtime: band.id })}
              >
                <span className="text-[0.9375rem] font-semibold leading-tight">
                  {band.label[locale]}
                </span>
                {/* A hint for the eye only: the button's name stays the band. */}
                {band.hint[locale] && (
                  <span
                    aria-hidden="true"
                    className="text-xs font-normal leading-snug text-fg-subtle transition-colors group-aria-pressed:text-accent/75"
                  >
                    {band.hint[locale]}
                  </span>
                )}
              </Chip>
            ))}
          </div>
        </div>

        <div className="grid gap-7 sm:grid-cols-2 sm:gap-6">
          <div>
            <p className="mb-3 text-sm font-semibold text-fg">
              {t("What kind", "Film, nebo seriál")}
            </p>
            <div className="flex w-full rounded-full bg-white/[0.05] p-1 ring-1 ring-inset ring-line sm:inline-flex sm:w-auto">
              {(["all", "movie", "tv"] as const).map((type) => (
                <Segment
                  key={type}
                  active={filters.type === type}
                  onClick={() => onChange({ ...filters, type })}
                >
                  {type === "all"
                    ? t("Either", "Obojí")
                    : type === "movie"
                      ? t("Film", "Film")
                      : t("Series", "Seriál")}
                </Segment>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-3 text-sm font-semibold text-fg">
              {t("Availability", "Dostupnost")}
            </p>
            <Switch
              active={filters.readyOnly}
              onClick={() => onChange({ ...filters, readyOnly: !filters.readyOnly })}
            >
              {t("Only what I can play now", "Jen to, co si můžu hned pustit")}
            </Switch>
          </div>
        </div>

        {genres.length > 0 && (
          <div>
            <label
              htmlFor="tonight-genre"
              className="mb-3 block text-sm font-semibold text-fg"
            >
              {t("In the mood for", "Máte chuť na")}
            </label>
            <select
              id="tonight-genre"
              value={filters.genre ?? ""}
              onChange={(event) =>
                onChange({ ...filters, genre: event.target.value || null })
              }
              className="field sm:max-w-xs"
            >
              <option value="">{t("Anything", "Cokoli")}</option>
              {genres.map((genre) => (
                <option key={genre} value={genre}>
                  {genre}
                </option>
              ))}
            </select>
          </div>
        )}

        {locale === "cs" ? (
          <p className="border-t border-line pt-5 text-sm text-fg-subtle">
            {/* The verb agrees with the first number: 1 vyhovuje, 3 vyhovují, 5 vyhovuje. */}
            {formatNumber(matching, locale)} z{" "}
            {formatCount(total, locale, {
              en: ["saved title", "saved titles"],
              cs: ["uloženého titulu", "uložených titulů", "uložených titulů"],
            })}{" "}
            {unchecked > 0 || unresolved > 0 ? "s jistotou " : ""}
            {pluralForm(matching, locale, {
              en: ["fits", "fit"],
              cs: ["vyhovuje", "vyhovují", "vyhovuje"],
            })}
            .
            {unresolved > 0 &&
              ` U ${formatCount(unresolved, locale, TITLES_GENITIVE)} ještě chybí podrobnosti.`}
            {unchecked > 0 &&
              ` U ${formatCount(unchecked, locale, TITLES_GENITIVE)} je ještě potřeba ověřit dostupnost.`}
          </p>
        ) : (
          <p className="border-t border-line pt-5 text-sm text-fg-subtle">
            {matching} of {total} saved titles {unchecked > 0 || unresolved > 0 ? "are confirmed to fit" : "fit"}.
            {unresolved > 0 && ` ${unresolved} still ${unresolved === 1 ? "needs" : "need"} title details.`}
            {unchecked > 0 && ` ${unchecked} still ${unchecked === 1 ? "needs" : "need"} an availability check.`}
          </p>
        )}
      </div>
    </div>
  );
}

/** A runtime band: a big tile with the band's hint under it. */
function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="chip group h-auto min-h-[4.25rem] flex-col items-start justify-center gap-1 whitespace-normal rounded-2xl px-4 py-3 text-left text-fg"
    >
      {children}
    </button>
  );
}

/** One option of the film / series segmented control. */
function Segment({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="h-10 flex-1 rounded-full px-5 text-sm font-medium text-fg-muted transition-[background-color,color,box-shadow] duration-200 hover:text-fg aria-pressed:bg-surface-3 aria-pressed:text-fg aria-pressed:shadow-[0_2px_10px_-2px_rgb(0_0_0/0.6)] sm:flex-none"
    >
      {children}
    </button>
  );
}

/** An on/off filter drawn as a switch; still a pressed/unpressed button. */
function Switch({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="group inline-flex min-h-11 items-center gap-3 rounded-full bg-white/[0.05] py-1.5 pl-1.5 pr-4 text-left text-sm font-medium text-fg-muted ring-1 ring-inset ring-line transition-[background-color,color,box-shadow] duration-200 hover:bg-white/[0.09] hover:text-fg aria-pressed:bg-accent-soft aria-pressed:text-accent aria-pressed:ring-accent/45"
    >
      <span
        aria-hidden="true"
        className="relative h-7 w-12 shrink-0 rounded-full bg-white/[0.12] transition-colors duration-300 group-aria-pressed:bg-accent"
      >
        <span className="absolute left-1 top-1 size-5 rounded-full bg-fg shadow-[0_1px_4px_rgb(0_0_0/0.5)] transition-transform duration-300 ease-[var(--ease-out-expo)] group-aria-pressed:translate-x-5 group-aria-pressed:bg-accent-ink" />
      </span>
      {children}
    </button>
  );
}

function PickCard({
  pick,
  savedReleaseDate,
  filters,
  onSpin,
  onMarkWatched,
}: {
  pick: TonightCandidate;
  savedReleaseDate: string;
  filters: TonightFilters;
  onSpin: () => void;
  /** Called as the card's own watched control is used, before it saves. */
  onMarkWatched: () => void;
}) {
  const locale = useLocale();
  const t = useT();
  const artwork = pick.backdropPath ?? pick.posterPath;
  const runtime = formatRuntime(pick.runtime, locale);

  // `WatchedButton` speaks the card language the rest of the app uses, so the
  // pick is converted rather than the button being reimplemented here.
  const asMediaItem = {
    id: pick.id,
    title: pick.title,
    media_type: pick.mediaType,
    poster_path: pick.posterPath,
    backdrop_path: pick.backdropPath,
    overview: pick.overview ?? "",
    // An incomplete catalogue reply must not discard the queue's known date.
    release_date: knownReleaseDate(pick.releaseDate) ?? knownReleaseDate(savedReleaseDate) ?? "",
    vote_average: pick.voteAverage,
  } as MediaItem;

  return (
    <div className="panel overflow-hidden shadow-[0_40px_90px_-40px_rgb(0_0_0/0.95)]">
      {/* Keyed by the title, so every new pick is revealed afresh. Only the
          picture and the title remount – the buttons below keep their nodes,
          so "Something else" keeps focus as it is pressed again and again. */}
      <div
        key={mediaItemKey(pick.id, pick.mediaType)}
        className="relative isolate flex min-h-[19rem] flex-col justify-end bg-surface-2 sm:min-h-[25rem] lg:min-h-[28rem]"
      >
        <div className="grain absolute inset-0 -z-10 overflow-hidden">
          {artwork && (
            <Image
              src={getImageUrl(artwork, "w780")}
              alt={pick.title}
              fill
              preload
              className="animate-hero-zoom object-cover object-[center_25%]"
            />
          )}
          <div className="absolute inset-0 bg-linear-to-t from-surface via-surface/55 to-surface/0" />
          <div className="absolute inset-0 bg-linear-to-r from-surface/70 via-surface/10 to-surface/0" />
        </div>

        <div className="animate-fade-up p-5 pt-20 sm:p-8 sm:pt-28">
          <p className="eyebrow mb-3 flex items-center gap-2">
            <Sparkles className="size-4 shrink-0" aria-hidden="true" />
            {reasonFor(pick, filters, locale)}
          </p>
          <h2 className="heading-display max-w-3xl text-4xl text-fg drop-shadow-[0_2px_24px_rgb(0_0_0/0.5)] sm:text-5xl lg:text-6xl">
            <Link
              href={mediaHref(pick.mediaType, pick.slug)}
              prefetch={false}
              className="rounded-md transition-colors hover:text-accent"
            >
              {pick.title}
            </Link>
          </h2>
        </div>
      </div>

      <div className="space-y-5 px-5 pb-5 pt-1 sm:px-8 sm:pb-8">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-fg-muted">
          <span className="flex items-center gap-1.5 font-medium text-fg">
            {pick.mediaType === "movie" ? (
              <Film className="size-4 text-fg-subtle" aria-hidden="true" />
            ) : (
              <Tv className="size-4 text-fg-subtle" aria-hidden="true" />
            )}
            {pick.mediaType === "movie" ? t("Film", "Film") : t("Series", "Seriál")}
          </span>
          {pick.year && (
            <>
              <span className="size-1 rounded-full bg-fg-subtle" aria-hidden="true" />
              <span className="tabular">{pick.year}</span>
            </>
          )}
          {runtime && (
            <>
              <span className="size-1 rounded-full bg-fg-subtle" aria-hidden="true" />
              <span className="flex items-center gap-1.5">
                <Clock className="size-4 text-fg-subtle" aria-hidden="true" />
                {runtime}
                {pick.mediaType === "tv" && t(" per episode", " na epizodu")}
              </span>
            </>
          )}
          {pick.voteAverage > 0 && (
            <>
              <span className="size-1 rounded-full bg-fg-subtle" aria-hidden="true" />
              <span className="flex items-center gap-1.5 font-semibold text-fg">
                <StarIcon className="size-4 fill-accent text-accent" aria-hidden="true" />
                <span className="tabular">
                  {locale === "cs"
                    ? formatNumber(pick.voteAverage, locale, {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })
                    : formatRating(pick.voteAverage, locale)}
                </span>
              </span>
            </>
          )}
        </div>

        {pick.providers.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {pick.providers.slice(0, 4).map((provider) => (
              <span
                key={provider.id}
                className="inline-flex h-9 items-center gap-2 rounded-full bg-white/[0.06] pl-1.5 pr-3.5 text-[0.8125rem] font-medium text-fg-muted ring-1 ring-inset ring-line"
              >
                {provider.logoPath ? (
                  <Image
                    src={getImageUrl(provider.logoPath, "w185")}
                    alt=""
                    width={24}
                    height={24}
                    className="size-6 rounded-full"
                  />
                ) : null}
                {provider.name}
              </span>
            ))}
          </div>
        )}

        {pick.overview && (
          <p className="max-w-2xl text-[0.9375rem] leading-relaxed text-fg-muted line-clamp-3 sm:text-base">
            {pick.overview}
          </p>
        )}

        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 pt-1 sm:flex sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={onSpin}
            className="btn btn-primary btn-lg group col-span-2"
          >
            <Dices
              className="size-5 transition-transform duration-500 ease-[var(--ease-spring)] group-hover:rotate-[20deg] group-active:rotate-[200deg]"
              aria-hidden="true"
            />
            {t("Something else", "Něco jiného")}
          </button>
          <Link
            href={mediaHref(pick.mediaType, pick.slug)}
            prefetch={false}
            className="btn btn-secondary btn-lg"
          >
            {t("Details", "Podrobnosti")}
          </Link>
          {/* Capture rather than bubble: the button stops its click from
              propagating. `contents` keeps the wrapper out of the layout. */}
          <span className="contents" onClickCapture={onMarkWatched}>
            <WatchedButton item={asMediaItem} variant="large" />
          </span>
        </div>
      </div>
    </div>
  );
}

function NothingMatches({ onReset }: { onReset: () => void }) {
  const locale = useLocale();
  const t = useT();
  return (
    <div className="panel px-6 py-12 text-center sm:py-14">
      <div className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl bg-surface-2 text-fg-subtle">
        <SlidersHorizontal className="size-6" aria-hidden="true" />
      </div>
      <p className="text-xl font-semibold text-fg">
        {t("Nothing on your list fits that.", "Nic z vašeho seznamu tomu neodpovídá.")}
      </p>
      <p className="mx-auto mt-2 max-w-md leading-relaxed text-fg-muted">
        {locale === "cs" ? (
          <>
            Zkuste některý filtr uvolnit – obvykle za to může „jen to, co si můžu
            hned pustit“, který se řídí službami uvedenými ve vašem profilu.
          </>
        ) : (
          <>
            Loosen a filter – &ldquo;only what I can play now&rdquo; is usually the
            one doing it, and it depends on the platforms named in your profile.
          </>
        )}
      </p>
      <button
        type="button"
        onClick={onReset}
        className="btn btn-primary mt-7"
      >
        {t("Clear the filters", "Zrušit filtry")}
      </button>
    </div>
  );
}

function NothingSaved() {
  const t = useT();
  return (
    <div className="panel px-6 py-14 text-center sm:py-20">
      <div className="mx-auto mb-6 grid size-16 place-items-center rounded-2xl bg-surface-2 text-fg-subtle">
        <Dices className="size-7" aria-hidden="true" />
      </div>
      <h2 className="text-2xl font-semibold text-fg">
        {t("Nothing to pick from yet", "Zatím není z čeho vybírat")}
      </h2>
      <p className="mx-auto mt-3 max-w-md leading-relaxed text-fg-muted">
        {t(
          "Save a few films and series, and this page will pick one for whatever evening you have – by length, by platform, by mood.",
          "Uložte si pár filmů a seriálů a tahle stránka vám vybere jeden na jakýkoli večer – podle délky, služby i nálady.",
        )}
      </p>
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

/**
 * The page before its shortlist is ready: the filters and the pick card in
 * outline. The spinner's live region still announces the wait, out of sight;
 * the shapes are decoration.
 */
function TonightSkeleton() {
  return (
    <div>
      <LoadingSpinner className="sr-only" />
      <div className="space-y-6 sm:space-y-8" aria-hidden="true">
        <div className="panel space-y-7 p-5 sm:p-7">
          <div>
            <div className="skeleton mb-3 h-4 w-44 rounded-full" />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
              {Array.from({ length: RUNTIME_BANDS.length }).map((_, index) => (
                <div key={index} className="skeleton h-[4.25rem] rounded-2xl" />
              ))}
            </div>
          </div>
          <div className="grid gap-7 sm:grid-cols-2 sm:gap-6">
            <div>
              <div className="skeleton mb-3 h-4 w-24 rounded-full" />
              <div className="skeleton h-12 w-full rounded-full sm:w-64" />
            </div>
            <div>
              <div className="skeleton mb-3 h-4 w-28 rounded-full" />
              <div className="skeleton h-11 w-72 max-w-full rounded-full" />
            </div>
          </div>
          <div className="border-t border-line pt-5">
            <div className="skeleton h-4 w-48 rounded-full" />
          </div>
        </div>

        <div className="panel overflow-hidden">
          <div className="skeleton flex min-h-[19rem] flex-col justify-end p-5 sm:min-h-[25rem] sm:p-8 lg:min-h-[28rem]">
            <div className="h-3 w-48 rounded-full bg-white/[0.06]" />
            <div className="mt-4 h-12 w-3/4 max-w-lg rounded-xl bg-white/[0.06]" />
          </div>
          <div className="space-y-5 p-5 sm:p-8 sm:pt-5">
            <div className="skeleton h-4 w-64 max-w-full rounded-full" />
            <div className="space-y-2">
              <div className="skeleton h-3.5 w-full max-w-2xl rounded-full" />
              <div className="skeleton h-3.5 w-5/6 max-w-xl rounded-full" />
            </div>
            <div className="flex gap-3">
              <div className="skeleton h-[3.25rem] w-48 rounded-full" />
              <div className="skeleton h-[3.25rem] w-32 rounded-full" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
