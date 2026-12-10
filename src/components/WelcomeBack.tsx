"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "@/i18n/Link";
import { Clapperboard, Sparkles, Tv, X } from "lucide-react";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { getReleasesSinceLastVisit } from "@/lib/api";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { useEpisodeProgress } from "@/contexts/EpisodeProgressContext";
import { useSettings } from "@/hooks/useSettings";
import {
  describeGap,
  isGapWorthShowing,
  beginVisit,
  completeVisit,
  type Visit,
} from "@/lib/last-visit";
import { getActiveProfileId } from "@/lib/profiles";
import { withProfileStorage } from "@/lib/profile-storage";
import { getWatchlist, type WatchlistItem } from "@/lib/watchlist";
import { getEpisodeProgress, type ShowProgress } from "@/lib/episode-progress";
import { readStoredSettings } from "@/lib/settings";
import { episodeCode } from "@/lib/calendar-ics";
import { getImageUrl } from "@/lib/tmdb-image";
import type { CalendarSeed } from "@/lib/release-calendar";
import type { MissedRelease } from "@/lib/since-last-visit-data";
import { mediaHref } from "@/lib/routes";
import { todayLocal } from "@/lib/dates";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatNumber, pluralForm } from "@/i18n/format";

function followedSeeds(watchlist: WatchlistItem[], shows: ShowProgress[]): CalendarSeed[] {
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
}

function readFollowedSeeds(): CalendarSeed[] {
  return followedSeeds(getWatchlist({ strict: true }), Object.values(getEpisodeProgress({ strict: true })));
}

/** Activity timestamps may reorder shows without changing what was checked. */
function seedSignature(seeds: CalendarSeed[]): string {
  return seeds.map((seed) => JSON.stringify(seed)).sort().join("\n");
}

/**
 * "Two of your shows aired while you were away."
 *
 * The most valuable thing a home page can do for somebody returning is be
 * different from how they left it. Everything else here is the same trending row
 * they saw last week; this strip is the part that rewards having come back.
 *
 * Renders nothing at all when there is nothing to say – which is most visits, and
 * is exactly why it lands when it does appear.
 */
export function WelcomeBack() {
  const { watchlist, profileId, refreshWatchlist, isLoading: isWatchlistLoading } = useWatchlist();
  const { shows, profileId: progressProfileId, refreshProgress, isLoading: isProgressLoading } = useEpisodeProgress();
  const { region } = useSettings();
  const locale = useLocale();
  const t = useT();

  const [visit, setVisit] = useState<Visit | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  const isLoading = isWatchlistLoading || isProgressLoading;

  // Capture once per session and profile; acknowledge only after a successful
  // check. The interval is the rendered profile's own: whoever else uses this
  // browser, with whatever they follow, cannot acknowledge it for them.
  // Repeated calls in one session return the interval already captured.
  useEffect(() => {
    if (isWatchlistLoading) return;
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- reading and
       capturing a browser-only store, which the server render cannot do */
    setVisit(beginVisit(profileId));
  }, [isWatchlistLoading, profileId]);

  // Tracked shows are followed even if they were never added to the queue.
  const seeds = useMemo(() => followedSeeds(watchlist, shows), [watchlist, shows]);
  const [loaded, setLoaded] = useState<{
    seeds: typeof seeds;
    region: string;
    attempt: number;
    releases: MissedRelease[];
    failure: "sources" | "releases" | null;
  } | null>(null);

  // A visit captured for another profile is never shown or completed here.
  const ownVisit = visit?.profileId === profileId ? visit : null;
  const previousVisit = ownVisit?.previous ?? null;
  const worthAsking = isGapWorthShowing(previousVisit) && seeds.length > 0;
  const currentLoad = loaded?.seeds === seeds && loaded.region === region && loaded.attempt === attempt
    ? loaded : null;
  const failed = currentLoad?.failure != null;

  useEffect(() => {
    if (!failed) return;
    const retry = () => setAttempt((current) => current + 1);
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [failed]);

  useEffect(() => {
    if (isLoading || !ownVisit || profileId !== progressProfileId) return;

    let isCurrent = true;
    const controller = new AbortController();
    const checkedSeeds = seedSignature(seeds);
    const refreshSources = () => {
      refreshWatchlist();
      refreshProgress();
    };
    // Empty context values can be rendering fallbacks after a refused read.
    // Compare both live sources with the titles actually checked, including
    // after waiting for the completion lock or another tab's storage event.
    const sourcesMatch = () => {
      try {
        const currentSeeds = withProfileStorage(profileId, readFollowedSeeds);
        if (seedSignature(currentSeeds) === checkedSeeds) return true;
        refreshSources();
      } catch (error) {
        console.error("Error reading followed titles for recent releases:", error);
        setLoaded({ seeds, region, attempt, releases: [], failure: "sources" });
      }
      return false;
    };
    const canComplete = () => isCurrent && !controller.signal.aborted &&
      getActiveProfileId({ strict: true }) === profileId &&
      readStoredSettings({ strict: true }).region === region && sourcesMatch();

    (async () => {
      if (!sourcesMatch()) return;
      if (!worthAsking || !previousVisit) {
        await completeVisit(ownVisit, canComplete);
        return;
      }

      try {
        const found = await getReleasesSinceLastVisit(
          seeds,
          todayLocal(new Date(previousVisit)),
          controller.signal,
        );
        if (isCurrent && !controller.signal.aborted) {
          setLoaded({ seeds, region, attempt, releases: found, failure: null });
          await completeVisit(ownVisit, canComplete);
        }
      } catch (error) {
        if (!isCurrent || controller.signal.aborted) return;
        console.error("Error loading what happened since the last visit:", error);
        setLoaded({ seeds, region, attempt, releases: [], failure: "releases" });
      }
    })();

    return () => {
      isCurrent = false;
      controller.abort();
    };
  }, [seeds, ownVisit, previousVisit, worthAsking, isLoading, region, profileId, progressProfileId, attempt, refreshWatchlist, refreshProgress]);

  if (dismissed || isLoading) return null;

  if (failed) {
    return (
      <LoadFailureNotice
        compact
        title={t("Could not load recent releases", "Nové premiéry se nepodařilo načíst")}
        description={currentLoad?.failure === "sources"
          ? t(
              "Your saved titles could not be read. Check your browser's storage settings or restore a backup and try again.",
              "Uložené tituly se nepodařilo přečíst. Zkontrolujte nastavení úložiště v prohlížeči nebo obnovte zálohu a zkuste to znovu.",
            )
          : t(
              "Check your connection and try again to see what came out while you were away.",
              "Zkontrolujte připojení a zkuste to znovu – uvidíte, co vyšlo, zatímco jste tu nebyli.",
            )}
        onRetry={() => setAttempt((current) => current + 1)}
      />
    );
  }

  if (!worthAsking || !previousVisit) return null;

  const releases = currentLoad?.releases ?? [];
  if (releases.length === 0) return null;

  return (
    <section
      aria-labelledby="welcome-back-heading"
      className="panel relative isolate overflow-hidden p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      {/* The faintest warm wash, so the one panel that is news reads as such. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-32 -z-10 size-80 rounded-full bg-accent/[0.07] blur-3xl"
      />

      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 pt-0.5">
            <h2
              id="welcome-back-heading"
              className="font-display text-2xl leading-tight tracking-[-0.01em] text-fg sm:text-[1.75rem]"
            >
              {locale === "cs" ? (
                <>Naposledy jste tu byli {describeGap(previousVisit, undefined, locale)}</>
              ) : (
                <>Since you were here {describeGap(previousVisit)}</>
              )}
            </h2>
            <p className="mt-1 text-sm text-fg-muted">
              {locale === "cs" ? (
                // The verb agrees with the count: vyšla 1 novinka, vyšly 2
                // novinky, vyšlo 5 novinek.
                pluralForm(releases.length, locale, {
                  en: ["", ""],
                  cs: [
                    `Mezitím vyšla ${formatNumber(releases.length, locale)} novinka z toho, co sledujete.`,
                    `Mezitím vyšly ${formatNumber(releases.length, locale)} novinky z toho, co sledujete.`,
                    `Mezitím vyšlo ${formatNumber(releases.length, locale)} novinek z toho, co sledujete.`,
                  ],
                })
              ) : (
                <>
                  {releases.length} thing{releases.length === 1 ? "" : "s"} you follow
                  came out.
                </>
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={t("Dismiss", "Zavřít")}
          className="btn btn-ghost btn-icon -mr-1.5 -mt-1.5 h-10 shrink-0"
        >
          <X className="size-[18px]" aria-hidden="true" />
        </button>
      </div>

      {/* Bleeds to the panel's edges so a long digest reads as continuing. */}
      <ul className="-mx-5 -my-2 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto overscroll-x-contain px-5 py-2 scrollbar-hide sm:-mx-6 sm:scroll-px-6 sm:gap-4 sm:px-6">
        {releases.map((release) => (
          <li key={release.key} className="w-28 shrink-0 snap-start sm:w-32">
            <Link
              href={mediaHref(release.mediaType, release.slug)}
              prefetch={false}
              className="group block rounded-xl"
            >
              <div className="relative aspect-2/3 overflow-hidden rounded-xl bg-surface-2 shadow-[var(--shadow-card)] ring-1 ring-inset ring-white/[0.06] transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:-translate-y-1">
                {release.posterPath ? (
                  <Image
                    src={getImageUrl(release.posterPath, "w185")}
                    alt={release.title}
                    fill
                    className="poster-zoom"
                  />
                ) : (
                  <div className="grid h-full place-items-center text-fg-subtle">
                    {release.mediaType === "tv" ? (
                      <Tv className="size-6" aria-hidden="true" />
                    ) : (
                      <Clapperboard className="size-6" aria-hidden="true" />
                    )}
                  </div>
                )}
              </div>
              <p className="mt-2.5 line-clamp-2 px-0.5 text-[0.8125rem] font-medium leading-snug text-fg transition-colors group-hover:text-accent">
                {release.title}
              </p>
              <p className="mt-0.5 line-clamp-1 px-0.5 text-[0.6875rem] text-fg-subtle tabular">
                {release.seasonNumber !== null && release.episodeNumber !== null
                  ? episodeCode(release.seasonNumber, release.episodeNumber)
                  : release.movieReleaseSource === "regional-theatrical"
                    ? t("In cinemas", "V kinech")
                    : t("Release date", "Premiéra")}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
