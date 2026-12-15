"use client";

import { NewlyAvailable } from "@/components/NewlyAvailable";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "@/i18n/Link";
import Image from "next/image";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { useWatched } from "@/contexts/WatchedContext";
import { MediaCard } from "@/components/MediaCard";
import { MediaListRow } from "@/components/MediaListRow";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { ShareListButton } from "@/components/ShareListButton";
import { WatchlistControls } from "@/components/WatchlistControls";
import { toast } from "@/components/Toast";
import { storageRefusedMessage } from "@/lib/media-list";
import { useProfileGuard } from "@/hooks/useProfileGuard";
import { useViewMode } from "@/hooks/useViewMode";
import { useRatings } from "@/hooks/useRatings";
import { useTitleJournal } from "@/hooks/useTitleJournal";
import { journalEntryFor } from "@/lib/title-journal";
import { JournalLine } from "@/components/JournalLine";
import { useSettingsKey } from "@/hooks/useSettings";
import { getWatchlistAvailabilityFor } from "@/lib/api";
import {
  ArrowRight,
  Trash2,
  Star,
  Bookmark,
  Eye,
  CalendarDays,
  Dices,
  Film,
  Swords,
  ListPlus,
  Users,
  BarChart3,
  ChevronDown,
  SearchX,
  Tv,
  type LucideIcon,
} from "lucide-react";
import { StarIcon } from "@/components/icons";
import { cn } from "@/lib/utils";
import { getImageUrl } from "@/lib/tmdb-image";
import {
  filterWatchlistItems,
  getDefaultPreferences,
  getPreferences,
  groupByAvailability,
  itemKey,
  savePreferences,
  sortWatchlistItems,
  subscribeToPreferences,
  type WatchlistViewItem,
} from "@/lib/watchlist-view";
import { sanitizeAvailabilityRefs, type WatchlistAvailability } from "@/lib/watchlist-availability";
import type { MediaItem } from "@/types/tmdb";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount, formatNumber, type PluralForms } from "@/i18n/format";

type Tab = "to-watch" | "watched";

// In display order – which is also arrow-key order for the tab list.
const TABS: readonly Tab[] = ["to-watch", "watched"];

// The Czech counts below agree in case and number with what follows them, so
// each carries its whole phrase; the English sentences stay as they were.
const WATCHED_TITLES: PluralForms = {
  en: ["title you already saw", "titles you already saw"],
  cs: ["zhlédnutý titul", "zhlédnuté tituly", "zhlédnutých titulů"],
};
const TITLES_TO_WATCH: PluralForms = {
  en: ["item to watch", "items to watch"],
  cs: ["titul ke zhlédnutí", "tituly ke zhlédnutí", "titulů ke zhlédnutí"],
};
// "U 1 uloženého titulu…", "u 5 uložených titulů…" – the genitive after "u".
const FAILED_TITLES: PluralForms = {
  en: ["saved title", "saved titles"],
  cs: ["uloženého titulu", "uložených titulů", "uložených titulů"],
};
// "Zbývá ověřit ještě 1 uložený titul / 2 uložené tituly / 5 uložených titulů."
const UNCHECKED_TITLES: PluralForms = {
  en: ["saved title", "saved titles"],
  cs: ["uložený titul", "uložené tituly", "uložených titulů"],
};
// The stat pills under the heading.
const FILMS: PluralForms = {
  en: ["film", "films"],
  cs: ["film", "filmy", "filmů"],
};
const SERIES: PluralForms = {
  en: ["series", "series"],
  cs: ["seriál", "seriály", "seriálů"],
};
const RATED: PluralForms = {
  en: ["rated", "rated"],
  cs: ["ohodnocený", "ohodnocené", "ohodnocených"],
};
const HIDDEN_TITLES: PluralForms = {
  en: ["more title not shown", "more titles not shown"],
  cs: [
    "další titul zatím není zobrazený",
    "další tituly zatím nejsou zobrazené",
    "dalších titulů zatím není zobrazeno",
  ],
};

function ToolLink({
  href,
  icon: Icon,
  label,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      className="chip group h-10 shrink-0 px-4"
    >
      <Icon
        className="size-4 text-fg-subtle transition-colors group-hover:text-accent"
        aria-hidden="true"
      />
      {label}
    </Link>
  );
}

/** One of the small counters under the heading. */
const STAT_PILL =
  "inline-flex h-8 items-center gap-1.5 rounded-full bg-white/[0.05] px-3 text-sm ring-1 ring-inset ring-line";

// The open tab lives in the URL fragment, which makes it linkable from
// elsewhere in the app and keeps the page statically rendered – unlike a search
// param, a fragment never reaches the server.
const WATCHED_FRAGMENT = "watched";

// Adding several titles in a row should cost one lookup, not one per click.
const AVAILABILITY_DELAY_MS = 300;

/**
 * How many titles are rendered before the visitor has to ask for more.
 *
 * A list is allowed to hold two thousand entries, and every one of them is a
 * card with its own image, its own buttons and its own subscriptions to three
 * contexts. Rendering all of that for a screen that shows thirty is what made
 * the biggest lists take seconds to open. Sixty is a few screens' worth, so
 * the button is out of sight until it is actually needed.
 */
const PAGE_SIZE = 60;

const NO_AVAILABILITY: WatchlistAvailability = {
  region: "",
  hasSelectedProviders: false,
  byKey: {},
  checked: 0,
  failedKeys: [],
};

// `history.replaceState` fires no `hashchange`, so the tab buttons notify the
// store themselves. `hashchange` still covers links, typed URLs and Back.
const fragmentListeners = new Set<() => void>();

/**
 * The Navigation API's `navigation`, where the browser has one.
 *
 * Declared on `window` by the DOM types, but absent at runtime in a browser
 * that predates it – hence the optional read.
 */
function navigationApi(): EventTarget | undefined {
  return (window as { navigation?: EventTarget }).navigation;
}

function subscribeToFragment(onChange: () => void) {
  fragmentListeners.add(onChange);
  window.addEventListener("hashchange", onChange);
  // Next's own navigations write the URL with `history.pushState`, which fires
  // neither `hashchange` nor anything else. On `/watchlist#watched`, the
  // header's "Watchlist" link is one: it pushes `/watchlist` – the To Watch tab
  // by this page's own reading – and the Watched tab stayed selected under a
  // URL that said otherwise. `currententrychange` fires for every same-document
  // URL change, `pushState` included. A browser without the API keeps the old
  // behaviour, and the tab follows the URL again on the next switch or reload.
  const navigation = navigationApi();
  navigation?.addEventListener("currententrychange", onChange);
  return () => {
    fragmentListeners.delete(onChange);
    window.removeEventListener("hashchange", onChange);
    navigation?.removeEventListener("currententrychange", onChange);
  };
}

/**
 * Record the open tab in the URL without navigating.
 *
 * Assigning `location.hash` used to do this, and it was a navigation: an empty
 * fragment means "the top of the document", so going back to "To Watch" jumped
 * the page to the top, and every switch – one per arrow key – stacked another
 * entry for the Back button to wade through. Replacing the current entry keeps
 * the link shareable with neither side effect. `null` state is what Next.js
 * expects here: it copies its own router state into the entry itself.
 */
function writeTabToFragment(tab: Tab) {
  const { pathname, search } = window.location;
  const fragment = tab === "watched" ? `#${WATCHED_FRAGMENT}` : "";
  window.history.replaceState(null, "", `${pathname}${search}${fragment}`);
  for (const listener of fragmentListeners) listener();
}

function readTabFromFragment(): Tab {
  return window.location.hash === `#${WATCHED_FRAGMENT}`
    ? "watched"
    : "to-watch";
}

export function WatchlistPageContent() {
  const locale = useLocale();
  const t = useT();
  const { checkProfile } = useProfileGuard("list");
  const {
    watchlist,
    profileId: watchlistProfileId,
    clearAll: clearWatchlist,
    isLoading: isWatchlistLoading,
  } = useWatchlist();
  const {
    watched,
    profileId: watchedProfileId,
    clearAll: clearWatched,
    isLoading: isWatchedLoading,
  } = useWatched();

  // A fragment never reaches the prerender – it is not sent to a server and
  // there is no server here anyway – so the static HTML always starts on the
  // first tab and switches once the browser takes over.
  const tab = useSyncExternalStore(
    subscribeToFragment,
    readTabFromFragment,
    () => "to-watch" as Tab,
  );
  const preferences = useSyncExternalStore(
    subscribeToPreferences,
    getPreferences,
    getDefaultPreferences,
  );
  const { viewMode } = useViewMode();
  const { ratingFor } = useRatings();
  const { journal } = useTitleJournal();
  const settingsKey = useSettingsKey();

  const [query, setQuery] = useState("");
  const [isClearing, setIsClearing] = useState(false);
  const clearPending = useRef(false);
  const [loadedAvailability, setLoadedAvailability] = useState<{
    key: string;
    attempt: number;
    data: WatchlistAvailability;
  } | null>(null);
  const [availabilityAttempt, setAvailabilityAttempt] = useState(0);
  const [checkingAvailabilityKey, setCheckingAvailabilityKey] =
    useState<string | null>(null);

  // How many titles are on screen. Reset whenever the view changes shape – a new
  // tab, filter, sort or query – because a count carried over from the previous
  // view would open a freshly filtered list already scrolled three pages deep.
  // Reset *during* the render that first sees the change rather than in an
  // effect, so the shorter list is never painted with the longer count first.
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const viewKey = [
    tab,
    preferences.type,
    preferences.sort,
    preferences.ratedOnly,
    preferences.grouping,
    query,
  ].join("|");
  const [renderedViewKey, setRenderedViewKey] = useState(viewKey);
  if (renderedViewKey !== viewKey) {
    setRenderedViewKey(viewKey);
    setVisibleCount(PAGE_SIZE);
  }

  const showMore = useCallback(() => {
    setVisibleCount((count) => count + PAGE_SIZE);
  }, []);

  const isLoading = isWatchlistLoading || isWatchedLoading;
  const wantsAvailability = preferences.grouping === "availability";

  // Both lists reduced to one shape, so everything downstream stops caring which
  // tab it came from.
  const allItems = useMemo<WatchlistViewItem[]>(
    () =>
      tab === "watched"
        ? watched.map((entry) => ({
            id: entry.id,
            title: entry.title,
            mediaType: entry.mediaType,
            posterPath: entry.posterPath,
            voteAverage: entry.voteAverage,
            releaseDate: entry.releaseDate,
            savedAt: entry.watchedAt,
            myRating: ratingFor(entry.id, entry.mediaType),
          }))
        : watchlist.map((entry) => ({
            id: entry.id,
            title: entry.title,
            mediaType: entry.mediaType,
            posterPath: entry.posterPath,
            voteAverage: entry.voteAverage,
            releaseDate: entry.releaseDate,
            savedAt: entry.addedAt,
            myRating: ratingFor(entry.id, entry.mediaType),
          })),
    [tab, watchlist, watched, ratingFor],
  );

  const counts = useMemo(
    () => ({
      all: allItems.length,
      movie: allItems.filter((item) => item.mediaType === "movie").length,
      tv: allItems.filter((item) => item.mediaType === "tv").length,
    }),
    [allItems],
  );

  const visibleItems = useMemo(
    () =>
      sortWatchlistItems(
        filterWatchlistItems(allItems, {
          type: preferences.type,
          query,
          ratedOnly: preferences.ratedOnly,
        }),
        preferences.sort,
      ),
    [
      allItems,
      preferences.type,
      preferences.sort,
      preferences.ratedOnly,
      query,
    ],
  );

  // Requested only when the grouping asks for it: it is one round trip and a
  // fan-out of cached TMDB reads, so it should not happen for a list nobody is
  // looking at that way. Keyed on the whole list rather than the filtered view,
  // so typing in the search box does not re-request anything.
  const availabilityKey = useMemo(
    () =>
      allItems
        .map((item) => itemKey(item.id, item.mediaType))
        .sort()
        .join(","),
    [allItems],
  );
  const availabilityRequestKey = `${settingsKey}|${availabilityKey}`;
  // Availability belongs to both the titles and the current region/platforms.
  // Hide the previous answer immediately, including during the debounce.
  const availability = loadedAvailability?.key === availabilityRequestKey
    ? loadedAvailability.data
    : NO_AVAILABILITY;
  const availabilityLoadKey = `${availabilityRequestKey}|${availabilityAttempt}`;
  const isCheckingAvailability = wantsAvailability &&
    checkingAvailabilityKey === availabilityLoadKey;
  const isAwaitingAvailability = wantsAvailability && allItems.length > 0 &&
    (loadedAvailability?.key !== availabilityRequestKey ||
      loadedAvailability.attempt !== availabilityAttempt);
  const isAvailabilityPending = isAwaitingAvailability || isCheckingAvailability;
  const retryAvailability = useCallback(() => {
    setAvailabilityAttempt((attempt) => attempt + 1);
  }, []);

  useEffect(() => {
    if (!wantsAvailability || isAvailabilityPending || availability.failedKeys.length === 0) return;

    window.addEventListener("online", retryAvailability);
    return () => window.removeEventListener("online", retryAvailability);
  }, [wantsAvailability, isAvailabilityPending, availability.failedKeys.length, retryAvailability]);

  useEffect(() => {
    if (!wantsAvailability || allItems.length === 0) return;

    let isCurrent = true;
    const controller = new AbortController();
    // Retry only unanswered requests and keep confirmed results on screen.
    // An answer from different titles or settings must never be merged in.
    const previous = loadedAvailability?.key === availabilityRequestKey
      ? loadedAvailability.data
      : null;
    const failedKeys = new Set(previous?.failedKeys ?? []);
    const refs = sanitizeAvailabilityRefs(
      allItems
        .filter((item) => failedKeys.size === 0 || failedKeys.has(itemKey(item.id, item.mediaType)))
        .map((item) => ({ id: item.id, mediaType: item.mediaType })),
    );

    const timer = setTimeout(async () => {
      // Flagged once the debounce actually fires rather than at the top of the
      // effect: every keystroke would otherwise flash the indicator for a
      // request that gets cancelled before it is ever sent.
      if (isCurrent) setCheckingAvailabilityKey(availabilityLoadKey);

      try {
        const result = await getWatchlistAvailabilityFor(refs, controller.signal);
        if (isCurrent) {
          const byKey = { ...previous?.byKey, ...result.byKey };
          setLoadedAvailability({
            key: availabilityRequestKey,
            attempt: availabilityAttempt,
            data: {
              ...result,
              byKey,
              checked: Object.keys(byKey).length,
              failedKeys: result.failedKeys,
            },
          });
        }
      } catch (error) {
        if (!isCurrent || controller.signal.aborted) return;
        console.error("Error loading watchlist availability:", error);
        if (isCurrent) {
          setLoadedAvailability({
            key: availabilityRequestKey,
            attempt: availabilityAttempt,
            data: {
              ...(previous ?? NO_AVAILABILITY),
              failedKeys: refs.map((ref) => itemKey(ref.id, ref.mediaType)),
            },
          });
        }
      } finally {
        if (isCurrent) setCheckingAvailabilityKey(null);
      }
    }, AVAILABILITY_DELAY_MS);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
      controller.abort();
    };
    // The key stands in for titles/settings. A settled answer is read only to
    // seed the next explicit retry; settling this request must not start another.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsAvailability, availabilityRequestKey, availabilityAttempt]);

  const uncheckedAvailabilityCount = Math.max(
    0,
    allItems.length - new Set([
      ...Object.keys(availability.byKey),
      ...availability.failedKeys,
    ]).size,
  );

  // The slice that is actually rendered. Grouping works on the slice too, so
  // "show more" extends every group at once rather than one group at a time.
  const shownItems = useMemo(
    () => visibleItems.slice(0, visibleCount),
    [visibleItems, visibleCount],
  );
  const hiddenCount = visibleItems.length - shownItems.length;

  const groups = useMemo(
    () =>
      wantsAvailability
        ? groupByAvailability(
            shownItems,
            availability.byKey,
            {
              hasSelectedProviders: availability.hasSelectedProviders,
              region: availability.region,
            },
            locale,
          )
        : null,
    [wantsAvailability, shownItems, availability, locale],
  );

  if (isLoading) {
    return (
      <div className="page-container pb-16 pt-10 sm:pt-14">
        <h1 className="sr-only">{t("My Watchlist", "Můj seznam")}</h1>
        <LoadingSpinner className="sr-only" />
        <WatchlistSkeleton />
      </div>
    );
  }

  // Nothing saved anywhere yet – the tabs would have nothing to switch between.
  if (watchlist.length === 0 && watched.length === 0) {
    return (
      <div className="page-container pb-16 pt-10 sm:pt-14">
        <div className="relative mx-auto flex max-w-2xl animate-fade-up flex-col items-center py-16 text-center sm:py-24">
          {/* A quiet stack of empty poster frames: the shape the page takes
              once something is saved. */}
          <div className="relative mb-9 h-28 w-40" aria-hidden="true">
            <div className="absolute left-2 top-3 h-24 w-16 -rotate-12 rounded-xl bg-surface-2 ring-1 ring-inset ring-line" />
            <div className="absolute right-2 top-3 h-24 w-16 rotate-12 rounded-xl bg-surface-2 ring-1 ring-inset ring-line" />
            <div className="absolute left-1/2 top-0 grid h-28 w-[4.5rem] -translate-x-1/2 place-items-center rounded-xl bg-surface-3 shadow-[var(--shadow-card)] ring-1 ring-inset ring-line-strong">
              <Bookmark className="size-7 text-accent" />
            </div>
          </div>
          <h1 className="heading-display text-4xl text-fg sm:text-5xl">
            {t("Your Watchlist is Empty", "Váš seznam je prázdný")}
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-fg-muted sm:text-lg">
            {t(
              "Start adding movies and TV shows you want to watch by clicking the bookmark icon on any media card, and use the eye icon to remember what you have already seen.",
              "Filmy a seriály, které chcete vidět, si přidáte ikonou záložky na kterékoli kartě. Ikonou oka si zase poznamenáte, co už jste viděli.",
            )}
          </p>
          <Link href="/" prefetch={false} className="btn btn-primary btn-lg mt-8">
            {t("Discover Content", "Procházet filmy a seriály")}
            <ArrowRight className="size-[18px]" aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  // Writing the fragment is what switches the tab: it notifies the store above
  // and leaves a URL that can be linked to, without a scroll or a Back entry.
  const selectTab = (next: Tab) => {
    writeTabToFragment(next);
  };

  // The WAI-ARIA tabs pattern: one tab stop for the whole list, and the arrow
  // keys move between tabs. Without this a keyboard user tabbed through both
  // buttons and the arrows did nothing, which is how a `role="tablist"` that is
  // not actually a tab list behaves. Selection follows focus (the pattern's
  // "automatic activation"), and focus is moved by id after the fragment is
  // written – the button already exists, only its `tabIndex` changes.
  const handleTabListKeyDown = (event: React.KeyboardEvent) => {
    const current = TABS.indexOf(tab);
    let next: Tab | undefined;

    switch (event.key) {
      case "ArrowRight":
        next = TABS[(current + 1) % TABS.length];
        break;
      case "ArrowLeft":
        next = TABS[(current - 1 + TABS.length) % TABS.length];
        break;
      case "Home":
        next = TABS[0];
        break;
      case "End":
        next = TABS[TABS.length - 1];
        break;
      default:
        return;
    }

    event.preventDefault();
    selectTab(next);
    document.getElementById(`${next}-tab`)?.focus();
  };

  // Both halves clear in a single write and both report a browser that refused
  // it. The watchlist used to be emptied a title at a time, which re-read and
  // rewrote the whole list once per entry and said nothing when a write failed.
  const handleClearAll = async () => {
    if (clearPending.current) return;
    const isWatchedTab = tab === "watched";
    const profileId = isWatchedTab ? watchedProfileId : watchlistProfileId;
    // Bind the action to the profile rendered on screen. Another tab may have
    // already switched the live keys before its storage events reach this page.
    if (!checkProfile(profileId)) return;

    const question = isWatchedTab
      ? t(
          "Are you sure you want to clear your entire watched list?",
          "Opravdu chcete vymazat všechny zhlédnuté tituly?",
        )
      : t(
          "Are you sure you want to clear your entire watchlist?",
          "Opravdu chcete vymazat celý svůj seznam?",
        );
    if (!confirm(question)) return;

    // The same profile must still be active after the blocking dialog closes.
    if (!checkProfile(profileId)) return;

    clearPending.current = true;
    setIsClearing(true);
    try {
      if (!(await (isWatchedTab ? clearWatched() : clearWatchlist())) && checkProfile(profileId)) {
        toast.showToast(
          storageRefusedMessage(locale),
          "error",
        );
      }
    } finally {
      clearPending.current = false;
      setIsClearing(false);
    }
  };

  const toMediaItem = (item: WatchlistViewItem): MediaItem => ({
    id: item.id,
    title: item.title,
    poster_path: item.posterPath,
    backdrop_path: null,
    overview: "",
    release_date: item.releaseDate,
    vote_average: item.voteAverage,
    vote_count: 0,
    genre_ids: [],
    media_type: item.mediaType,
  });

  const renderItems = (sectionItems: WatchlistViewItem[]) =>
    viewMode === "list" ? (
      <div className="flex flex-col gap-3">
        {sectionItems.map((item) => (
          <div key={itemKey(item.id, item.mediaType)}>
            <MediaListRow item={toMediaItem(item)} />
            <JournalLine
              entry={journalEntryFor(journal, item.id, item.mediaType)}
              showViewings={tab === "watched"}
              className="mt-1.5 px-1"
            />
          </div>
        ))}
      </div>
    ) : (
      // Columns from the room the grid has, like `MediaGrid`: two on a phone,
      // up to six or seven on a wide screen. Each card brings its own 2:3
      // poster and the caption under it, so the cell is only given a width.
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] gap-x-3 gap-y-7 sm:grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))] sm:gap-x-5 sm:gap-y-9 lg:grid-cols-[repeat(auto-fill,minmax(min(100%,11.5rem),1fr))]">
        {sectionItems.map((item) => (
          <div
            key={itemKey(item.id, item.mediaType)}
            className="group/item relative min-w-0"
          >
            <MediaCard
              item={toMediaItem(item)}
              size="medium"
              fluid
              showOverlay={true}
              forceShowOverlay={false}
            />
            <JournalLine
              entry={journalEntryFor(journal, item.id, item.mediaType)}
              showViewings={tab === "watched"}
              className="mt-1 px-0.5"
            />
            {/* Added over the card rather than inside `MediaCard`: this score is
                the visitor's own and belongs to their lists, not to every grid on
                the site. A layer the size of the poster – not of the cell, which
                also holds the caption – pins it to the poster's corner, and it
                steps aside while the card's hover details use that corner. */}
            {item.myRating !== null && (
              <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[2/3]">
                <span
                  className="glass absolute bottom-2 left-2 z-10 inline-flex h-6 items-center gap-1 rounded-full border-accent/40 px-2 text-xs font-semibold text-accent transition-opacity duration-300 group-focus-within/item:opacity-0 group-hover/item:opacity-0"
                  title={t(
                    `You rated this ${item.myRating}/10`,
                    `Vaše hodnocení: ${item.myRating}/10`,
                  )}
                >
                  <StarIcon className="size-3 fill-accent text-accent" aria-hidden="true" />
                  <span className="tabular">{item.myRating}</span>
                  <span className="sr-only">
                    {t("out of 10, your rating", "z 10, vaše hodnocení")}
                  </span>
                </span>
              </div>
            )}
          </div>
        ))}
      </div>
    );

  const hasItemsOnTab = allItems.length > 0;
  const ratedOnTab = allItems.filter((item) => item.myRating !== null).length;
  const CountIcon = tab === "watched" ? Eye : Bookmark;

  return (
    <div className="page-container pb-16 pt-10 sm:pb-20 sm:pt-14">
      <header className="mb-8 flex flex-col gap-6 sm:mb-10 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 animate-fade-up">
          <p className="eyebrow mb-3">{t("Your library", "Vaše knihovna")}</p>
          <h1 className="heading-display text-5xl text-fg sm:text-6xl">
            {t("My Watchlist", "Můj seznam")}
          </h1>

          {/* At a glance: how much is on this tab, of what kind, and how much
              of it already carries a score of the visitor's own. */}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <p className={cn(STAT_PILL, "tabular font-medium text-fg")}>
              <CountIcon
                className={cn(
                  "size-3.5",
                  tab === "watched" ? "text-success" : "text-accent",
                )}
                aria-hidden="true"
              />
              {locale === "cs"
                ? formatCount(
                    tab === "watched" ? watched.length : watchlist.length,
                    locale,
                    tab === "watched" ? WATCHED_TITLES : TITLES_TO_WATCH,
                  )
                : tab === "watched"
                  ? `${watched.length} ${
                      watched.length === 1 ? "title" : "titles"
                    } you already saw`
                  : `${watchlist.length} ${
                      watchlist.length === 1 ? "item" : "items"
                    } to watch`}
            </p>
            {hasItemsOnTab && (
              <span className={cn(STAT_PILL, "text-fg-muted")}>
                <Film className="size-3.5 text-fg-subtle" aria-hidden="true" />
                <span className="tabular">
                  {formatCount(counts.movie, locale, FILMS)}
                </span>
                <span className="text-fg-subtle" aria-hidden="true">
                  ·
                </span>
                <Tv className="size-3.5 text-fg-subtle" aria-hidden="true" />
                <span className="tabular">
                  {formatCount(counts.tv, locale, SERIES)}
                </span>
              </span>
            )}
            {ratedOnTab > 0 && (
              <span className={cn(STAT_PILL, "text-fg-muted")}>
                <StarIcon className="size-3.5 fill-accent text-accent" aria-hidden="true" />
                <span className="tabular">
                  {formatCount(ratedOnTab, locale, RATED)}
                </span>
              </span>
            )}
          </div>
        </div>

        {hasItemsOnTab && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Link
              href="/calendar"
              prefetch={false}
              className="btn btn-secondary btn-sm hidden sm:inline-flex"
            >
              <CalendarDays className="size-4" aria-hidden="true" />
              {t("Calendar", "Kalendář")}
            </Link>
            <ShareListButton
              items={visibleItems.map((item) => ({
                id: item.id,
                mediaType: item.mediaType,
              }))}
              defaultTitle={
                tab === "watched"
                  ? t("What I have watched", "Moje zhlédnuté tituly")
                  : t("My watchlist", "Můj seznam")
              }
            />
            <button
              onClick={handleClearAll}
              // Not native `disabled`, which blurs the focused button in
              // browsers; `handleClearAll` already refuses a second clear.
              aria-disabled={isClearing}
              className="btn btn-ghost btn-sm text-fg-subtle hover:bg-danger-soft hover:text-danger aria-disabled:cursor-wait"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              {t("Clear All", "Vymazat vše")}
            </button>
          </div>
        )}
      </header>

      {/* Everything that can be done *with* a watchlist, rather than to it.
          These pages were otherwise reachable only from the footer, which is
          not where anyone looks while standing in front of their own list. */}
      {hasItemsOnTab && (
        <nav
          aria-label={t("Watchlist tools", "Nástroje seznamu")}
          // A row that scrolls sideways on a phone and bleeds to the screen's
          // edge there, like the carousels; on a wider screen it simply wraps.
          className="-mx-4 mb-8 flex gap-2 overflow-x-auto px-4 py-1 scrollbar-hide sm:mx-0 sm:mb-10 sm:flex-wrap sm:overflow-visible sm:px-0"
        >
          <ToolLink
            href="/tonight"
            icon={Dices}
            label={t("Pick for tonight", "Vybrat na dnešní večer")}
          />
          <ToolLink
            href="/watchlist/ranking"
            icon={Swords}
            label={t("Rank these", "Seřadit seznam")}
          />
          <ToolLink
            href="/lists"
            icon={ListPlus}
            label={t("Your lists", "Vaše seznamy")}
          />
          <ToolLink
            href="/ratings"
            icon={Star}
            label={t("What I rated", "Moje hodnocení")}
          />
          <ToolLink
            href="/match"
            icon={Users}
            label={t("Compare with a friend", "Porovnat seznamy")}
          />
          <ToolLink
            href="/stats"
            icon={BarChart3}
            label={t("Your stats", "Vaše statistiky")}
          />
        </nav>
      )}

      {/* What on this list a service added lately; nothing when there is
          nothing, and only on the tab that is the list itself. */}
      {tab === "to-watch" && <NewlyAvailable className="mb-8 sm:mb-10" />}

      <div
        role="tablist"
        aria-label={t("Watchlist sections", "Části seznamu")}
        className="mb-8 flex items-center gap-7 border-b border-line sm:mb-10"
        onKeyDown={handleTabListKeyDown}
      >
        <TabButton
          tab="to-watch"
          activeTab={tab}
          onSelect={selectTab}
          icon={<Bookmark className="size-[18px]" aria-hidden="true" />}
          label={t("To Watch", "Ke zhlédnutí")}
          count={watchlist.length}
          // The accent the watchlist carries in the navigation counter
          countClassName="bg-accent-soft text-accent"
        />
        <TabButton
          tab="watched"
          activeTab={tab}
          onSelect={selectTab}
          icon={<Eye className="size-[18px]" aria-hidden="true" />}
          label={t("Watched", "Zhlédnuto")}
          count={watched.length}
          countClassName="bg-success-soft text-success"
        />
      </div>

      <div
        role="tabpanel"
        id={`${tab}-panel`}
        aria-labelledby={`${tab}-tab`}
        tabIndex={-1}
      >
        {!hasItemsOnTab ? (
          <EmptyTab tab={tab} />
        ) : (
          <>
            <WatchlistControls
              preferences={preferences}
              onChange={savePreferences}
              query={query}
              onQueryChange={setQuery}
              counts={counts}
              isCheckingAvailability={isCheckingAvailability}
            />

            {wantsAvailability && (
              <>
                {isAvailabilityPending ? (
                  <p role="status" className="mb-6 flex items-center gap-2.5 text-sm text-fg-muted">
                    <span
                      className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-fg/15 border-t-accent"
                      aria-hidden="true"
                    />
                    {t(
                      "Checking streaming availability…",
                      "Ověřujeme dostupnost na streamovacích službách…",
                    )}
                  </p>
                ) : availability.failedKeys.length > 0 && (
                  <div className="panel mb-8">
                    <LoadFailureNotice
                      title={t(
                        "Could not check streaming availability",
                        "Dostupnost na streamovacích službách se nepodařilo ověřit",
                      )}
                      description={t(
                        `Availability could not be checked for ${availability.failedKeys.length} saved ${availability.failedKeys.length === 1 ? "title" : "titles"}. Try again to check them.${availability.checked > 0 ? " Confirmed results are still shown below." : ""}`,
                        `U ${formatCount(availability.failedKeys.length, locale, FAILED_TITLES)} se dostupnost nepodařilo ověřit. Zkuste to znovu.${availability.checked > 0 ? " Výsledky, které se ověřit podařilo, zůstávají zobrazené níže." : ""}`,
                      )}
                      onRetry={retryAvailability}
                      compact
                    />
                  </div>
                )}
                {!isAvailabilityPending && uncheckedAvailabilityCount > 0 && (
                  <p className="mb-6 text-sm text-fg-subtle" role="note">
                    {locale === "cs" ? (
                      <>
                        Zbývá ověřit ještě{" "}
                        {formatCount(uncheckedAvailabilityCount, locale, UNCHECKED_TITLES)}.
                        {" "}Dostupnost se ověřuje jen u omezeného počtu titulů najednou.
                      </>
                    ) : (
                      <>
                        {uncheckedAvailabilityCount} more saved {uncheckedAvailabilityCount === 1 ? "title has" : "titles have"} not been checked.
                        {" "}Availability is checked for a limited number of titles at a time.
                      </>
                    )}
                  </p>
                )}
              </>
            )}

            {visibleItems.length === 0 ? (
              <div className="flex flex-col items-center py-16 text-center">
                <div className="mb-5 grid size-14 place-items-center rounded-2xl bg-surface-2 text-fg-subtle">
                  <SearchX className="size-6" aria-hidden="true" />
                </div>
                <p className="max-w-sm text-fg-muted">
                  {t(
                    "Nothing here matches those filters.",
                    "Těmto filtrům tu nic neodpovídá.",
                  )}
                </p>
              </div>
            ) : (
              <>
                {groups ? (
                  <div className="space-y-14 sm:space-y-16">
                    {groups.map((group) => (
                      <section key={group.id}>
                        <div className="mb-5 sm:mb-6">
                          <h2 className="section-title flex flex-wrap items-center gap-x-3 gap-y-2">
                            {group.label}
                            {/* Reads "(12)" to a screen reader, as it always
                                did; on screen the count is a pill. */}
                            <span className="tag h-6 px-2 font-sans text-xs tabular text-fg-muted">
                              <span className="sr-only">(</span>
                              {group.items.length}
                              <span className="sr-only">)</span>
                            </span>
                            {group.id === "mine" && (
                              <ProviderLogos
                                availability={availability}
                                items={group.items}
                              />
                            )}
                          </h2>
                          {group.hint && (
                            <p className="mt-1.5 text-sm text-fg-subtle">
                              {group.hint}
                            </p>
                          )}
                        </div>
                        {renderItems(group.items)}
                      </section>
                    ))}
                  </div>
                ) : (
                  renderItems(shownItems)
                )}

                {hiddenCount > 0 && (
                  <ShowMoreButton
                    hiddenCount={hiddenCount}
                    onShowMore={showMore}
                  />
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/**
 * The platforms behind a group heading.
 *
 * Answers "on which of mine?" without opening a single title – the whole reason
 * to group this way.
 */
function ProviderLogos({
  availability,
  items,
}: {
  availability: WatchlistAvailability;
  items: WatchlistViewItem[];
}) {
  const byId = new Map<number, { name: string; logoPath: string | null }>();

  for (const item of items) {
    const entry = availability.byKey[itemKey(item.id, item.mediaType)];
    for (const provider of entry?.providers ?? []) {
      if (!byId.has(provider.id)) {
        byId.set(provider.id, {
          name: provider.name,
          logoPath: provider.logoPath,
        });
      }
    }
  }

  const logos = [...byId.entries()].filter(([, provider]) => provider.logoPath);
  if (logos.length === 0) return null;

  return (
    <span className="flex items-center gap-1.5">
      {logos.slice(0, 6).map(([id, provider]) => (
        <span
          key={id}
          className="relative size-7 overflow-hidden rounded-lg bg-surface-2 ring-1 ring-inset ring-line"
          title={provider.name}
        >
          <Image
            src={getImageUrl(provider.logoPath, "w185")}
            alt={provider.name}
            fill
            className="object-cover"
          />
        </span>
      ))}
    </span>
  );
}

function TabButton({
  tab,
  activeTab,
  onSelect,
  icon,
  label,
  count,
  countClassName,
}: {
  tab: Tab;
  activeTab: Tab;
  onSelect: (tab: Tab) => void;
  icon: React.ReactNode;
  label: string;
  count: number;
  countClassName: string;
}) {
  const isActive = tab === activeTab;

  return (
    <button
      type="button"
      role="tab"
      id={`${tab}-tab`}
      aria-selected={isActive}
      aria-controls={`${tab}-panel`}
      // Roving tabindex: only the selected tab is in the Tab order, and the
      // arrow keys (handled on the tab list) move between the rest.
      tabIndex={isActive ? 0 : -1}
      onClick={() => onSelect(tab)}
      className={cn(
        "-mb-px flex h-12 items-center gap-2 border-b-2 text-[0.9375rem] font-semibold transition-colors focus-visible:outline-offset-[-2px]",
        isActive
          ? "border-accent text-fg"
          : "border-transparent text-fg-subtle hover:border-line-strong hover:text-fg",
      )}
    >
      {icon}
      {label}
      <span
        className={cn(
          "tag tabular h-5 rounded-full px-1.5 text-[0.6875rem]",
          countClassName,
          // The active tab is already marked by its underline and brighter
          // label, so the idle badge only needs to recede.
          !isActive && "opacity-60",
        )}
      >
        {count}
      </span>
    </button>
  );
}

/**
 * The rest of the list, a page at a time.
 *
 * Styled like `LoadMoreButton` but not that component: it exists to await a
 * fetch and show a spinner while it does, and there is nothing to fetch here –
 * the titles are already in memory, only unrendered.
 */
function ShowMoreButton({
  hiddenCount,
  onShowMore,
}: {
  hiddenCount: number;
  onShowMore: () => void;
}) {
  const locale = useLocale();
  const nextBatch = Math.min(hiddenCount, PAGE_SIZE);

  return (
    <div className="mt-12 flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={onShowMore}
        className="btn btn-secondary"
      >
        <ChevronDown className="size-[18px]" aria-hidden="true" />
        {locale === "cs" ? (
          <>Zobrazit ještě {formatNumber(nextBatch, locale)}</>
        ) : (
          <>Show {nextBatch} more</>
        )}
      </button>
      <p className="text-sm text-fg-subtle tabular">
        {locale === "cs" ? (
          formatCount(hiddenCount, locale, HIDDEN_TITLES)
        ) : (
          <>
            {hiddenCount} more {hiddenCount === 1 ? "title" : "titles"} not shown
          </>
        )}
      </p>
    </div>
  );
}

function EmptyTab({ tab }: { tab: Tab }) {
  const t = useT();
  return (
    <div className="flex flex-col items-center py-16 text-center sm:py-20">
      <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-surface-2 text-fg-subtle">
        {tab === "watched" ? (
          <Eye className="size-6" aria-hidden="true" />
        ) : (
          <Bookmark className="size-6" aria-hidden="true" />
        )}
      </div>
      <p className="max-w-md leading-relaxed text-fg-muted">
        {tab === "watched"
          ? t(
              "Nothing marked as watched yet. Use the eye icon on any poster to remember what you have seen – it leaves your watchlist and stops showing up in your recommendations.",
              "Zatím tu nic zhlédnutého není. Ikonou oka na kterémkoli plakátu si poznamenáte, co už jste viděli – titul tím zmizí ze seznamu a přestane se vám objevovat v doporučeních.",
            )
          : t(
              "Nothing waiting to be watched. Add titles with the bookmark icon on any poster.",
              "Na zhlédnutí tu nic nečeká. Tituly si přidáte ikonou záložky na kterémkoli plakátu.",
            )}
      </p>
      {tab === "to-watch" && (
        <Link href="/" prefetch={false} className="btn btn-primary mt-7">
          {t("Discover Content", "Procházet filmy a seriály")}
          <ArrowRight className="size-[18px]" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

/**
 * The page before the lists have been read from storage: the header, the tabs,
 * the toolbar and a grid of posters, in the shapes that replace them.
 */
function WatchlistSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="skeleton h-3 w-24 rounded-full" />
      <div className="skeleton mt-4 h-12 w-72 max-w-full rounded-2xl sm:h-14" />
      <div className="mt-5 flex gap-2">
        <div className="skeleton h-8 w-32 rounded-full" />
        <div className="skeleton h-8 w-40 rounded-full" />
      </div>
      <div className="mt-10 flex gap-7 border-b border-line pb-3">
        <div className="skeleton h-6 w-28 rounded-full" />
        <div className="skeleton h-6 w-24 rounded-full" />
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <div className="skeleton h-11 w-full rounded-full sm:w-60" />
        <div className="skeleton h-11 w-full rounded-[0.875rem] sm:w-72" />
        <div className="skeleton h-11 w-48 rounded-[0.875rem]" />
      </div>
      <div className="mt-10 grid grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] gap-x-3 gap-y-7 sm:grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))] sm:gap-x-5 sm:gap-y-9 lg:grid-cols-[repeat(auto-fill,minmax(min(100%,11.5rem),1fr))]">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i}>
            <div className="skeleton aspect-[2/3] rounded-xl" />
            <div className="skeleton mt-3 h-3.5 w-4/5 rounded-full" />
            <div className="skeleton mt-2 h-3 w-1/2 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
