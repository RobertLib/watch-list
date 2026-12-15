"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EyeOff } from "lucide-react";
import { MediaCarousel } from "@/components/MediaCarousel";
import { CarouselSkeleton } from "@/components/skeletons";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { useWatched } from "@/contexts/WatchedContext";
import { useRatings } from "@/hooks/useRatings";
import { useNotInterested } from "@/hooks/useNotInterested";
import { toast } from "@/components/Toast";
import { storageRefusedMessage } from "@/lib/media-list";
import { findGenreById, genreName } from "@/lib/genre-catalog";
import type { NotInterested } from "@/lib/not-interested";
import { useSettingsKey } from "@/hooks/useSettings";
import { getWatchlistRecommendations } from "@/lib/api";
import type {
  RecommendationReason,
  RecommendationSeed,
  RecommendationsResult,
} from "@/lib/recommendations";
import { mediaItemKey } from "@/lib/utils";
import type { MediaItem, MediaType } from "@/types/tmdb";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import type { Locale } from "@/i18n/locale";
import { formatNumber, pluralForm } from "@/i18n/format";

// Adding several titles in a row should cost one request, not one per click.
const REFRESH_DELAY_MS = 500;

const EMPTY_RESULT: RecommendationsResult = { items: [], basedOn: [], reasons: {} };

/**
 * "Recommended for You" carousel driven by the watchlist and the watched list.
 *
 * Both lists are client state (browser storage), so the picks are requested
 * after mount – the home page itself stays statically rendered.
 */
export function RecommendedForYou() {
  const locale = useLocale();
  const t = useT();
  const {
    watchlist,
    isLoading: isWatchlistLoading,
    profileId: watchlistOwner,
  } = useWatchlist();
  const {
    watched,
    isLoading: isWatchedLoading,
    profileId: watchedOwner,
  } = useWatched();
  const { ratingFor, profileId: ratingsOwner } = useRatings();
  const { hidden, hide, unhide, profileId: hiddenOwner } = useNotInterested();
  const settingsKey = useSettingsKey();
  const isLoading = isWatchlistLoading || isWatchedLoading;
  // Whose lists these are. Each store names the profile it last loaded, and
  // any one of them moving on means the picks on screen are someone else's.
  const owner = `${watchlistOwner}|${watchedOwner}|${ratingsOwner}|${hiddenOwner}`;

  const watchlistSeeds = useMemo(
    () => toSeeds(watchlist, (item) => item.addedAt, ratingFor),
    [watchlist, ratingFor],
  );
  const watchedSeeds = useMemo(
    () => toSeeds(watched, (item) => item.watchedAt, ratingFor),
    [watched, ratingFor],
  );
  const seedCount = watchlistSeeds.length + watchedSeeds.length;
  const [attempt, setAttempt] = useState(0);

  // The picks on screen, together with the lists, owner and settings they were
  // built from. Holding them together is what lets "still fetching" be derived
  // below rather than tracked as a flag the effect has to raise on its way in.
  const [loaded, setLoaded] = useState<Loaded>({
    seeds: null, hidden: null, owner, settingsKey, attempt, failed: false, result: EMPTY_RESULT,
  });
  // Cards hidden while this row was up, by this profile. They stay as a tile
  // with an undo until the row is rebuilt for someone or somewhere else; one
  // hidden earlier, or in another tab, is simply not there.
  const [hiddenHere, setHiddenHere] = useState<{ owner: string; keys: ReadonlySet<string> }>(
    () => ({ owner, keys: new Set() }),
  );
  const hiddenHereKeys = hiddenHere.owner === owner ? hiddenHere.keys : NONE;
  const hiddenKeys = useMemo(
    () => new Set(hidden.map((entry) => mediaItemKey(entry.id, entry.mediaType))),
    [hidden],
  );
  // The control to give focus to once its card or tile is on screen: the one
  // that was clicked is about to unmount.
  const focusNext = useRef<{ key: string; control: "hide" | "undo" } | null>(null);

  const isFetching =
    loaded.attempt !== attempt ||
    loaded.owner !== owner ||
    loaded.settingsKey !== settingsKey ||
    loaded.hidden !== hidden ||
    loaded.seeds?.[0] !== watchlistSeeds || loaded.seeds?.[1] !== watchedSeeds;
  // An edit to the same profile's lists – usually the heart or the eye on one
  // of these very cards – keeps the carousel on screen while it refreshes.
  // Swapping it for a skeleton unmounted the card that was just clicked, took
  // its focus and the scroll position with it, and jumped the layout for the
  // half second of debounce plus the request.
  const isRevalidating = isFetching && isSameAudience(loaded, owner, settingsKey, attempt);
  // Anything else – another profile, region or platform choice – means the
  // picks on screen belong to someone or somewhere else. Never leave those
  // actionable during a refresh.
  const result = isFetching && !isRevalidating ? EMPTY_RESULT : loaded.result;

  useEffect(() => {
    // Nothing saved yet – the carousel renders nothing either way, so there is
    // no request to make.
    if (isLoading || seedCount === 0) return;

    let isCurrent = true;
    const controller = new AbortController();
    const seeds = [watchlistSeeds, watchedSeeds] as const;
    // A card hidden from this row is acted on like a saved one: it keeps its
    // place – as the tile with its undo – while the refresh brings a new pick.
    const saved = new Set(
      [...watchlistSeeds, ...watchedSeeds, ...hidden].map((seed) => mediaItemKey(seed.id, seed.mediaType)),
    );

    const timer = setTimeout(async () => {
      try {
        const recommendations = await getWatchlistRecommendations(
          watchlistSeeds,
          watchedSeeds,
          controller.signal,
          hidden.map(({ id, mediaType }) => ({ id, mediaType })),
        );
        if (isCurrent && !controller.signal.aborted) {
          setLoaded((previous) => ({
            seeds, hidden, owner, settingsKey, attempt, failed: false,
            result: isSameAudience(previous, owner, settingsKey, attempt)
              ? keepInPlace(previous.result, recommendations, saved)
              : recommendations,
          }));
        }
      } catch (error) {
        if (!isCurrent || controller.signal.aborted) return;
        console.error("Error loading recommendations:", error);
        setLoaded((previous) =>
          // The picks already on screen are still this profile's, for these
          // settings. A refresh that failed is no reason to take them away.
          isSameAudience(previous, owner, settingsKey, attempt) &&
          previous.result.items.length > 0
            ? { ...previous, seeds, hidden }
            : { seeds, hidden, owner, settingsKey, attempt, failed: true, result: EMPTY_RESULT },
        );
      }
    }, REFRESH_DELAY_MS);

    // Superseded lists/settings and navigation release their queued work too.
    return () => {
      isCurrent = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [watchlistSeeds, watchedSeeds, hidden, seedCount, isLoading, owner, settingsKey, attempt]);

  const onHide = useCallback(async (item: MediaItem) => {
    const key = mediaItemKey(item.id, item.media_type);
    focusNext.current = { key, control: "undo" };
    setHiddenHere((current) => ({
      owner,
      keys: new Set([...(current.owner === owner ? current.keys : []), key]),
    }));
    const stored = await hide({
      id: item.id,
      mediaType: item.media_type,
      title: item.title,
      posterPath: item.poster_path,
    });
    if (!stored) toast.showToast(storageRefusedMessage(locale), "error");
  }, [hide, locale, owner]);

  const onUndo = useCallback(async (item: MediaItem) => {
    focusNext.current = { key: mediaItemKey(item.id, item.media_type), control: "hide" };
    const stored = await unhide(item.id, item.media_type);
    if (!stored) toast.showToast(storageRefusedMessage(locale), "error");
  }, [unhide, locale]);

  const focusIfNext = useCallback((key: string, control: "hide" | "undo") => (element: HTMLElement | null) => {
    const next = focusNext.current;
    if (!element || next?.key !== key || next.control !== control) return;
    focusNext.current = null;
    element.focus();
  }, []);

  if (isLoading || seedCount === 0) return null;

  if (isFetching && result.items.length === 0) {
    return <CarouselSkeleton titleWidth="w-64" />;
  }

  if (loaded.failed) {
    return (
      <LoadFailureNotice
        compact
        title={t("Could not load recommendations", "Doporučení se nepodařilo načíst")}
        description={t(
          "Recommendations or streaming availability could not be checked. Your saved lists are still here.",
          "Nepodařilo se ověřit doporučení ani dostupnost na streamovacích službách. Vaše uložené seznamy zůstávají, jak byly.",
        )}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    );
  }

  // Hidden elsewhere – before this row came up, or in another tab – is gone.
  const items = result.items.filter((item) => {
    const key = mediaItemKey(item.id, item.media_type);
    return !hiddenKeys.has(key) || hiddenHereKeys.has(key);
  });

  if (items.length === 0) return null;

  return (
    <MediaCarousel
      id="recommended-for-you"
      title={t("Recommended for You", "Doporučujeme vám")}
      subtitle={buildSubtitle(result.basedOn, locale)}
      items={items}
      renderItem={(item, card) => {
        const key = mediaItemKey(item.id, item.media_type);

        if (hiddenKeys.has(key)) {
          return (
            <div className="grid aspect-[2/3] w-[9.5rem] place-content-center gap-3 rounded-xl border border-dashed border-line p-4 text-center sm:w-44 lg:w-48">
              <EyeOff className="mx-auto size-5 text-fg-subtle" aria-hidden="true" />
              <p className="text-sm leading-snug text-fg-muted" role="status">
                {t(
                  `We won’t recommend “${item.title}” again.`,
                  `„${item.title}“ už doporučovat nebudeme.`,
                )}
              </p>
              <button
                ref={focusIfNext(key, "undo")}
                type="button"
                onClick={() => onUndo(item)}
                className="btn btn-secondary btn-sm mx-auto"
                aria-label={`${t("Undo hiding", "Vrátit skrytý titul")}: ${item.title}`}
              >
                {t("Undo", "Vrátit")}
              </button>
            </div>
          );
        }

        const reason = reasonText(result.reasons[key], locale);

        return (
          <>
            {card}
            {/* `w-0 min-w-full`: as wide as the card, never wider. */}
            <div className="mt-1 w-0 min-w-full px-0.5">
              {reason && (
                <p className="truncate text-xs text-fg-subtle" title={reason}>
                  {reason}
                </p>
              )}
              <button
                ref={focusIfNext(key, "hide")}
                type="button"
                onClick={() => onHide(item)}
                className="mt-1 inline-flex items-center gap-1.5 rounded text-xs font-medium text-fg-subtle transition-colors hover:text-fg"
                aria-label={`${t("Not interested", "Nezajímá mě")}: ${item.title}`}
              >
                <EyeOff className="size-3.5" aria-hidden="true" />
                {t("Not interested", "Nezajímá mě")}
              </button>
            </div>
          </>
        );
      }}
    />
  );
}

const NONE: ReadonlySet<string> = new Set();

/**
 * "Like Dune and Arrival", "Podobné jako Duna" – the seeds a pick came from,
 * named without declension: after "jako" a Czech title stays as it is.
 */
export function reasonText(reason: RecommendationReason | undefined, locale: Locale): string | null {
  if (!reason) return null;

  if (reason.kind === "like") {
    return locale === "cs"
      ? `Podobné jako ${reason.titles.join(" a ")}`
      : `Like ${reason.titles.join(" and ")}`;
  }

  const names = reason.genreIds
    .map((id) => findGenreById(reason.mediaType, id))
    .filter((genre) => genre !== undefined)
    .map((genre) => genreName(genre, locale));
  if (names.length === 0) return null;

  return locale === "cs"
    ? `Podle vašich žánrů: ${names.join(", ")}`
    : `From your genres: ${names.join(", ")}`;
}

interface Loaded {
  seeds: readonly [RecommendationSeed[], RecommendationSeed[]] | null;
  /** The hidden titles the picks were built without. */
  hidden: NotInterested | null;
  owner: string;
  settingsKey: string;
  attempt: number;
  failed: boolean;
  result: RecommendationsResult;
}

/**
 * Whether loaded picks were built for this profile, settings and attempt, and
 * differ – if at all – only in the lists, which the profile itself edited.
 * A first load has no picks to keep, and a retry starts from a failure.
 */
function isSameAudience(
  loaded: Loaded,
  owner: string,
  settingsKey: string,
  attempt: number,
): boolean {
  return loaded.seeds !== null &&
    loaded.owner === owner &&
    loaded.settingsKey === settingsKey &&
    loaded.attempt === attempt;
}

/**
 * Fold a refreshed result into the one on screen without reshuffling it.
 *
 * Cards that are still recommended keep their places, and so does any card
 * that is now saved or watched – the one the visitor just acted on, which
 * would otherwise vanish from under the pointer, its button showing the new
 * state instead. Cards no longer recommended leave, and new picks join at the
 * end: the row is every fresh pick, plus the cards acted on while it was up.
 */
function keepInPlace(
  shown: RecommendationsResult,
  fresh: RecommendationsResult,
  saved: Set<string>,
): RecommendationsResult {
  const freshKeys = new Set(fresh.items.map((item) => mediaItemKey(item.id, item.media_type)));
  const kept = shown.items.filter((item) => {
    const key = mediaItemKey(item.id, item.media_type);
    return freshKeys.has(key) || saved.has(key);
  });
  const keptKeys = new Set(kept.map((item) => mediaItemKey(item.id, item.media_type)));
  const added = fresh.items.filter(
    (item) => !keptKeys.has(mediaItemKey(item.id, item.media_type)),
  );

  return {
    items: [...kept, ...added],
    basedOn: fresh.basedOn,
    // A kept card that is no longer recommended keeps the reason it came with.
    reasons: { ...shown.reasons, ...fresh.reasons },
  };
}

/** Newest first, since the latest picks describe the current mood best. */
function toSeeds<T extends { id: number; mediaType: MediaType; title: string }>(
  items: T[],
  savedAt: (item: T) => string,
  ratingFor: (id: number, mediaType: MediaType) => number | null,
): Array<{
  id: number;
  mediaType: MediaType;
  title: string;
  rating?: number;
}> {
  return [...items]
    .sort(
      (a, b) => new Date(savedAt(b)).getTime() - new Date(savedAt(a)).getTime(),
    )
    .map((item) => {
      const rating = ratingFor(item.id, item.mediaType);

      return {
        id: item.id,
        mediaType: item.mediaType,
        title: item.title,
        // Omitted rather than sent as null, so the server can tell "no opinion"
        // from a score it should weigh.
        ...(rating === null ? {} : { rating }),
      };
    });
}

/** e.g. "Based on Dune and Arrival, plus 3 more from your lists" */
function buildSubtitle(basedOn: string[], locale: Locale): string | undefined {
  const titles = basedOn.filter(Boolean);
  if (titles.length === 0) return undefined;

  const shown = titles.slice(0, 2);
  const remaining = titles.length - shown.length;

  if (locale === "cs") {
    // "titulu"/"titulů" carries the case, so the names themselves – in quotes –
    // never have to be declined.
    const quoted = shown.map((title) => `„${title}“`);
    if (remaining > 0) {
      const more = pluralForm(remaining, locale, {
        en: ["more", "more"],
        cs: ["dalšího", "dalších", "dalších"],
      });
      return `Na základě titulů ${quoted.join(", ")} a ${formatNumber(remaining, locale)} ${more} z vašich seznamů`;
    }
    return quoted.length === 1
      ? `Na základě titulu ${quoted[0]} z vašich seznamů`
      : `Na základě titulů ${quoted.join(" a ")} z vašich seznamů`;
  }

  const named = shown.join(" and ");

  return remaining > 0
    ? `Based on ${named}, plus ${remaining} more from your lists`
    : `Based on ${named} from your lists`;
}
