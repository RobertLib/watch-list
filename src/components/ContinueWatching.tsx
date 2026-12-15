"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "@/i18n/Link";
import { Check, ChevronLeft, ChevronRight, Clock, Play, Tv } from "lucide-react";
import { getContinueWatching } from "@/lib/api";
import { useEpisodeProgress } from "@/contexts/EpisodeProgressContext";
import { toast } from "@/components/Toast";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { useLocalDay } from "@/hooks/useLocalDay";
import { storageRefusedMessage } from "@/lib/media-list";
import { todayLocal } from "@/lib/dates";
import { getImageUrl } from "@/lib/tmdb-image";
import { cn } from "@/lib/utils";
import type { UpNextEpisode } from "@/lib/continue-watching";
import { getEpisodeProgress, type ShowRef } from "@/lib/episode-progress";
import { getActiveProfileId } from "@/lib/profiles";
import { tvHref } from "@/lib/routes";
import { useT, useLocale } from "@/i18n/LocaleProvider";
import { useTitleJournal } from "@/hooks/useTitleJournal";
import { journalEntryFor } from "@/lib/title-journal";
import { createSlug } from "@/lib/utils";

// Ticking several episodes in a row should cost one request, not one per click.
const REFRESH_DELAY_MS = 500;

/**
 * "Continue Watching" – the next unwatched episode of every show in progress.
 *
 * Episode ticks are browser state, so the row is requested after mount and the
 * home page itself stays statically rendered, exactly like the recommendations.
 */
export function ContinueWatching() {
  const locale = useLocale();
  // The owner must stay with the loaded progress and its write callbacks until
  // the context refreshes, even if another tab already changed the active pointer.
  const { shows, profileId, isLoading, setSeasonWatched, isEpisodeWatched } =
    useEpisodeProgress();
  const today = useLocalDay();
  const t = useT();
  const { journal } = useTitleJournal();

  // Shows put on hold in the diary sit this row out. Keyed by their ids, so a
  // note written on another title does not ask for the row again.
  const onHoldIds = shows
    .filter((show) => journalEntryFor(journal, show.tvId, "tv").onHold)
    .map((show) => show.tvId)
    .join(",");
  const onHold = useMemo(() => {
    const ids = new Set(onHoldIds.split(",").filter(Boolean).map(Number));
    return shows.filter((show) => ids.has(show.tvId));
  }, [shows, onHoldIds]);
  const seeds = useMemo(
    () =>
      shows
        .filter((show) => !onHold.includes(show))
        .map((show) => ({
          tvId: show.tvId,
          name: show.name,
          posterPath: show.posterPath,
          seasons: show.seasons,
          updatedAt: show.updatedAt,
        })),
    [shows, onHold],
  );

  // The episodes on screen, together with the ticks they were resolved from.
  // Keeping the two in one place is what lets "still fetching" be derived below
  // instead of tracked as a second flag the effect has to set on the way in.
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{
    seeds: typeof seeds | null;
    profileId: string;
    day: string;
    attempt: number;
    episodes: UpNextEpisode[];
    failed: boolean;
  }>({ seeds: null, profileId, day: today, attempt, episodes: [], failed: false });

  // Keep a card while its tick advances, but never keep one from a removed show
  // or another profile. A profile can contain the same shows with other ticks.
  const episodes = loaded.profileId === profileId && loaded.day === today
    ? loaded.episodes.filter((episode) =>
        seeds.some((seed) => seed.tvId === episode.tvId),
      )
    : [];
  const isFetching =
    loaded.profileId !== profileId || loaded.day !== today ||
    loaded.seeds !== seeds || loaded.attempt !== attempt;
  const failed = !isFetching && loaded.failed;
  const { attachRow, canScrollLeft, canScrollRight, scrollPage } =
    useRowScroll(episodes.length);

  useEffect(() => {
    if (!failed) return;
    const retry = () => setAttempt((current) => current + 1);
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [failed]);

  useEffect(() => {
    // Nothing tracked yet, or nothing in progress – the row renders nothing
    // either way, so there is no request to make.
    if (isLoading || !today || seeds.length === 0) return;

    let isCurrent = true;
    const controller = new AbortController();
    // A sleeping tab can cross midnight before its day timer or cleanup runs.
    const isCurrentDay = () => isCurrent && today === todayLocal();

    const timer = setTimeout(async () => {
      if (!isCurrentDay()) return;
      try {
        const next = await getContinueWatching(seeds, controller.signal);
        if (isCurrentDay()) setLoaded({ seeds, profileId, day: today, attempt, episodes: next, failed: false });
      } catch (error) {
        if (!isCurrentDay() || controller.signal.aborted) return;
        console.error("Error loading continue watching:", error);
        setLoaded({ seeds, profileId, day: today, attempt, episodes: [], failed: true });
      }
    }, REFRESH_DELAY_MS);

    // New ticks, a new day or another profile all supersede this answer.
    return () => {
      isCurrent = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [seeds, isLoading, profileId, today, attempt]);

  if (isLoading) return null;
  // Every show in progress is on hold: no row to load, but still the way back.
  if (seeds.length === 0) return onHold.length > 0 ? <NothingToContinue onHold={onHold} /> : null;

  if (isFetching && episodes.length === 0) {
    return <ContinueWatchingSkeleton />;
  }

  if (failed) {
    return (
      <LoadFailureNotice
        title={t(
          "Could not load Continue Watching",
          "Řadu Pokračovat ve sledování se nepodařilo načíst",
        )}
        onRetry={() => setAttempt((current) => current + 1)}
        compact
      />
    );
  }

  // Every tracked show is caught up: nothing to continue, and what is still
  // coming belongs in the release calendar rather than here. A show on hold
  // is still named, since this row is the one place that says where it went.
  if (episodes.length === 0) return onHold.length > 0 ? <NothingToContinue onHold={onHold} /> : null;

  return (
    <section aria-labelledby="continue-watching-heading">
      <div className="mb-5 flex items-end justify-between gap-4 sm:mb-6">
        <div className="min-w-0">
          <h2 id="continue-watching-heading" className="section-title">
            {t("Continue Watching", "Pokračovat ve sledování")}
          </h2>
          <p className="mt-1.5 text-sm text-fg-subtle">
            {t(
              "Pick up where you left off – tick an episode and the next one takes its place.",
              "Navažte tam, kde jste skončili – odškrtněte epizodu a na její místo přijde další.",
            )}
          </p>
        </div>
        {(canScrollLeft || canScrollRight) && (
          <div className="hidden shrink-0 items-center gap-2 md:flex">
            <RowArrow
              direction="left"
              enabled={canScrollLeft}
              onClick={() => scrollPage(-1)}
            />
            <RowArrow
              direction="right"
              enabled={canScrollRight}
              onClick={() => scrollPage(1)}
            />
          </div>
        )}
      </div>

      {/* Bleeds to the page's edge like the carousels below it, so the row
          reads as continuing past the screen; snaps a card to the start. */}
      <div
        ref={attachRow}
        className="-mx-4 -my-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 py-3 scrollbar-hide sm:-mx-6 sm:scroll-px-6 sm:gap-4 sm:px-6 lg:-mx-10 lg:scroll-px-10 lg:px-10"
      >
        {episodes.map((episode) => (
          <UpNextCard
            // One card per show, kept across its episodes: when the next
            // episode replaces a ticked one it arrives in the same card, so
            // the Watched button that was just pressed keeps keyboard focus
            // instead of being unmounted from under it.
            key={episode.tvId}
            episode={episode}
            isWatched={isEpisodeWatched(
              episode.tvId,
              episode.seasonNumber,
              episode.episodeNumber,
            )}
            onMarkWatched={async () => {
              // Another tab can change storage before its event reaches this
              // render. Do not restore a removed show or write to its new owner.
              try {
                if (
                  getActiveProfileId({ strict: true }) !== profileId ||
                  !getEpisodeProgress({ strict: true })[String(episode.tvId)]
                ) return;

                // The card only moves on once the tick is stored; a refused
                // write leaves it retryable. Marking is idempotent because the
                // old card can still receive clicks while its replacement loads.
                if (await setSeasonWatched(
                  toShowRef(episode),
                  episode.seasonNumber,
                  [episode.episodeNumber],
                  true,
                  { requireTracked: true },
                )) return;
              } catch (error) {
                console.error("Error reading episode progress before marking watched:", error);
              }
              toast.showToast(storageRefusedMessage(locale), "error");
            }}
          />
        ))}
      </div>

      <OnHoldLine onHold={onHold} className="mt-3" />
    </section>
  );
}

/**
 * Where a show put on hold went – and the way back to it, since its page is
 * where the hold comes off. Nothing when no show is on hold.
 */
function OnHoldLine({ onHold, className }: { onHold: { tvId: number; name: string }[]; className?: string }) {
  const t = useT();
  if (onHold.length === 0) return null;

  return (
    <p className={cn("text-sm text-fg-subtle", className)}>
      {t("On hold:", "Odloženo:")}{" "}
      {onHold.map((show, index) => (
        <span key={show.tvId}>
          {index > 0 && ", "}
          <Link href={tvHref(createSlug(show.name, show.tvId))} prefetch={false} className="link rounded">
            {show.name}
          </Link>
        </span>
      ))}
    </p>
  );
}

/**
 * The row with no episodes in it – every show in progress on hold or caught
 * up – kept to its heading and the shows on hold. Without it, putting the one
 * series in progress on hold took the row away, and with it the only link
 * back that said where the series went.
 */
function NothingToContinue({ onHold }: { onHold: { tvId: number; name: string }[] }) {
  const t = useT();

  return (
    <section aria-labelledby="continue-watching-heading">
      <h2 id="continue-watching-heading" className="section-title">
        {t("Continue Watching", "Pokračovat ve sledování")}
      </h2>
      <p className="mt-1.5 text-sm text-fg-subtle">
        {t("Nothing to pick up right now.", "Teď není na co navázat.")}
      </p>
      <OnHoldLine onHold={onHold} className="mt-3" />
    </section>
  );
}

/**
 * Whether the row can scroll either way, for its arrows – measured on scroll,
 * when the row or the window changes size, and when cards come or go.
 *
 * A callback ref rather than an object one: the row mounts and unmounts as the
 * section moves between its skeleton, failure and loaded states, and the
 * listeners have to follow the element that is actually on the page.
 */
function useRowScroll(itemCount: number) {
  const [row, setRow] = useState<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    if (!row) return;

    const measure = () => {
      setCanScrollLeft(row.scrollLeft > 0);
      setCanScrollRight(row.scrollLeft < row.scrollWidth - row.clientWidth - 1);
    };
    const frame = requestAnimationFrame(measure);
    const observer = typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(measure);
    observer?.observe(row);
    row.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);

    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      row.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [row, itemCount]);

  return {
    attachRow: setRow,
    canScrollLeft,
    canScrollRight,
    // Most of a screen at a time, so the last card in view stays in view.
    scrollPage: (direction: 1 | -1) => {
      if (!row) return;
      row.scrollBy({
        left: direction * Math.max(row.clientWidth * 0.8, 240),
        behavior: "smooth",
      });
    },
  };
}

/**
 * One of the row's arrows, built like the carousels' own: an arrow with
 * nowhere to go is `aria-disabled` and out of the tab order rather than
 * `disabled`, so the one that has focus at the end of the row keeps it.
 */
function RowArrow({
  direction,
  enabled,
  onClick,
}: {
  direction: "left" | "right";
  enabled: boolean;
  onClick: () => void;
}) {
  const t = useT();
  const Icon = direction === "left" ? ChevronLeft : ChevronRight;

  return (
    <button
      type="button"
      onClick={enabled ? onClick : undefined}
      className={cn(
        "grid size-10 place-items-center rounded-full bg-white/[0.06] text-fg ring-1 ring-inset ring-line transition-all duration-200",
        enabled
          ? "hover:bg-white/[0.14] active:scale-90"
          : "pointer-events-none cursor-default opacity-35",
      )}
      aria-label={
        direction === "left"
          ? t("Scroll left", "Posunout doleva")
          : t("Scroll right", "Posunout doprava")
      }
      aria-disabled={!enabled}
      tabIndex={enabled ? undefined : -1}
    >
      <Icon className="size-5" aria-hidden="true" />
    </button>
  );
}

function toShowRef(episode: UpNextEpisode): ShowRef {
  return {
    tvId: episode.tvId,
    name: episode.showName,
    posterPath: episode.posterPath,
  };
}

function UpNextCard({
  episode,
  isWatched,
  onMarkWatched,
}: {
  episode: UpNextEpisode;
  isWatched: boolean;
  onMarkWatched: () => Promise<void>;
}) {
  const t = useT();
  const saving = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const code = `S${String(episode.seasonNumber).padStart(2, "0")}E${String(
    episode.episodeNumber,
  ).padStart(2, "0")}`;
  const progressPercent =
    episode.airedCount > 0
      ? (episode.watchedCount / episode.airedCount) * 100
      : 0;

  // The episode still is the point of the card; the poster is the fallback for
  // an episode TMDB has no image for yet, which is common for a fresh airing.
  const artwork = episode.stillPath
    ? getImageUrl(episode.stillPath, "w500")
    : episode.posterPath
      ? getImageUrl(episode.posterPath, "w500")
      : null;

  return (
    <div className="flex w-[17.5rem] shrink-0 snap-start flex-col sm:w-80">
      <Link
        href={tvHref(episode.slug)}
        prefetch={false}
        className="group block rounded-xl"
      >
        <div className="relative aspect-video overflow-hidden rounded-xl bg-surface-2 shadow-[var(--shadow-card)] ring-1 ring-inset ring-white/[0.06] transition-[translate,box-shadow] duration-500 ease-[var(--ease-out-expo)] group-hover:-translate-y-1 group-hover:shadow-[0_24px_48px_-20px_rgb(0_0_0/0.9)]">
          {artwork ? (
            <Image
              src={artwork}
              alt={`${episode.showName} ${code}`}
              fill
              className={cn(
                "poster-zoom",
                // A poster standing in for a still would be cropped to a strip;
                // containing it keeps the whole image visible instead.
                !episode.stillPath && "object-contain",
              )}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-sm text-fg-subtle">
              <Tv className="size-6" aria-hidden="true" />
              {t("No image", "Bez obrázku")}
            </div>
          )}

          <div className="absolute inset-0 bg-linear-to-t from-canvas/45 via-canvas/0 to-canvas/25" />
          <span className="glass absolute left-2.5 top-2.5 inline-flex h-6 items-center rounded-lg border-white/10 px-2 text-[0.6875rem] font-semibold tracking-wide text-fg tabular">
            {code}
          </span>
          {episode.runtime && (
            <span className="glass absolute right-2.5 top-2.5 inline-flex h-6 items-center gap-1 rounded-lg border-white/10 px-2 text-[0.6875rem] font-semibold text-fg-muted tabular">
              <Clock className="size-3" aria-hidden="true" />
              {episode.runtime} min
            </span>
          )}

          {/* The play glyph that comes up on hover: the card leads to the
              episode's show page. Decoration – the link has its name. */}
          <span
            aria-hidden="true"
            className="absolute left-1/2 top-1/2 grid size-12 -translate-x-1/2 -translate-y-1/2 scale-90 place-items-center rounded-full bg-fg/90 text-canvas opacity-0 shadow-lg transition-all duration-300 ease-[var(--ease-out-expo)] group-hover:scale-100 group-hover:opacity-100"
          >
            <Play className="ml-0.5 size-5 fill-current" />
          </span>
        </div>

        <div className="mt-3 px-0.5">
          <p className="line-clamp-1 text-[0.9375rem] font-medium leading-snug text-fg transition-colors group-hover:text-accent">
            {episode.showName}
          </p>
          {episode.episodeName && (
            <p className="mt-0.5 line-clamp-1 text-[0.8125rem] text-fg-subtle">
              {episode.episodeName}
            </p>
          )}
        </div>
      </Link>

      <div className="mt-3 flex grow flex-col gap-3.5 px-0.5">
        <div className="flex items-center gap-3 text-xs text-fg-subtle">
          <div
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10"
            role="progressbar"
            aria-valuenow={episode.watchedCount}
            aria-valuemin={0}
            aria-valuemax={episode.airedCount}
            aria-label={t(
              `${episode.showName} progress`,
              `${episode.showName} – postup ve sledování`,
            )}
          >
            <div
              className={cn(
                "h-full rounded-full transition-[width] duration-500 ease-[var(--ease-out-expo)]",
                progressPercent >= 100 ? "bg-success" : "bg-accent",
              )}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <span className="shrink-0 font-medium tabular">
            {episode.watchedCount} / {episode.airedCount}
          </span>
        </div>

        <div className="mt-auto flex gap-2">
          <Link
            href={tvHref(episode.slug)}
            prefetch={false}
            className="btn btn-secondary btn-sm h-10 flex-1"
          >
            <Play className="size-4" aria-hidden="true" />
            {t("Details", "Podrobnosti")}
          </Link>
          <button
            onClick={async () => {
              if (saving.current || isWatched) return;
              saving.current = true;
              setIsSaving(true);
              try {
                await onMarkWatched();
              } finally {
                saving.current = false;
                setIsSaving(false);
              }
            }}
            // Not native `disabled`: browsers blur a disabled button, and this
            // one stays inactive until the next episode loads into the card.
            // The handler above already refuses a repeat click.
            aria-disabled={isWatched || isSaving}
            className={cn(
              "btn btn-sm h-10 flex-1 ring-1 ring-inset aria-disabled:cursor-default",
              // Solid green once ticked, while the next episode loads in.
              isWatched
                ? "bg-success text-canvas ring-success aria-disabled:opacity-100"
                : "bg-success-soft text-success ring-success/30 hover:bg-success hover:text-canvas aria-disabled:opacity-60",
            )}
            aria-label={
              isWatched
                ? t(
                    `${episode.showName} ${code} is watched`,
                    `${episode.showName} ${code} – zhlédnuto`,
                  )
                : t(
                    `Mark ${episode.showName} ${code} as watched`,
                    `Označit ${episode.showName} ${code} jako zhlédnuté`,
                  )
            }
          >
            <Check
              className={cn("size-4", isWatched && "animate-pop")}
              strokeWidth={2.5}
              aria-hidden="true"
            />
            {t("Watched", "Zhlédnuto")}
          </button>
        </div>
      </div>
    </div>
  );
}

function ContinueWatchingSkeleton() {
  return (
    <section aria-hidden="true">
      <div className="mb-5 sm:mb-6">
        <div className="skeleton h-8 w-64 max-w-full rounded-xl" />
        <div className="skeleton mt-2.5 h-3.5 w-96 max-w-full rounded-full" />
      </div>
      <div className="flex gap-3 overflow-hidden sm:gap-4">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="w-[17.5rem] shrink-0 sm:w-80">
            <div className="skeleton aspect-video rounded-xl" />
            <div className="skeleton mt-3 h-3.5 w-3/5 rounded-full" />
            <div className="skeleton mt-2 h-3 w-2/5 rounded-full" />
            <div className="skeleton mt-4 h-1.5 rounded-full" />
            <div className="mt-3.5 flex gap-2">
              <div className="skeleton h-10 flex-1 rounded-full" />
              <div className="skeleton h-10 flex-1 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
