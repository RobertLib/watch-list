"use client";

import { useId, useMemo, useRef, useState, useTransition } from "react";
import Image from "next/image";
import {
  Check,
  ChevronDown,
  Circle,
  CircleCheck,
  Clock,
  Calendar,
} from "lucide-react";
import { StarIcon } from "@/components/icons";
import { getImageUrl } from "@/lib/tmdb-image";
import { fetchSeasonDetails } from "@/lib/api";
import { useEpisodeProgress } from "@/contexts/EpisodeProgressContext";
import { useProfileGuard } from "@/hooks/useProfileGuard";
import { useLocalDay } from "@/hooks/useLocalDay";
import { toast } from "@/components/Toast";
import { storageRefusedMessage } from "@/lib/media-list";
import { cn } from "@/lib/utils";
import { formatTmdbDate, releaseYear } from "@/lib/dates";
import type { ShowRef } from "@/lib/episode-progress";
import type { Season, SeasonDetails, Episode } from "@/types/tmdb";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount, type PluralForms, formatRating } from "@/i18n/format";
import type { Locale } from "@/i18n/locale";

const EPISODES: PluralForms = {
  en: ["episode", "episodes"],
  cs: ["epizoda", "epizody", "epizod"],
};

interface TVSeasonsProps {
  seasons: Season[];
  tvId: number;
  showName: string;
  posterPath: string | null;
}

function formatDate(
  dateStr: string | null | undefined,
  locale: Locale,
): string | null {
  return formatTmdbDate(
    dateStr,
    {
      year: "numeric",
      month: "short",
      day: "numeric",
    },
    locale,
  );
}

function hasAired(episode: Pick<Episode, "air_date">, today: string): boolean {
  return !!episode.air_date && episode.air_date <= today;
}

function EpisodeRow({
  episode,
  show,
  today,
  checkProfile,
}: {
  episode: Episode;
  show: ShowRef;
  today: string;
  checkProfile: () => boolean;
}) {
  const { isEpisodeWatched, setSeasonWatched } = useEpisodeProgress();
  const locale = useLocale();
  const t = useT();
  const saving = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const hasOverview = Boolean(episode.overview);
  const aired = hasAired(episode, today);
  const watched = isEpisodeWatched(
    show.tvId,
    episode.season_number,
    episode.episode_number,
  );

  const label = `S${String(episode.season_number).padStart(2, "0")}E${String(
    episode.episode_number,
  ).padStart(2, "0")}`;

  return (
    <div
      className={cn(
        // On a phone the overview drops under the picture and the title, at
        // full width (`contents` below lets it leave its column there); from
        // `sm` up it sits in the text column. Reading order is the same both
        // ways – picture, title, overview, tick.
        "grid grid-cols-[7rem_minmax(0,1fr)_auto] gap-x-3 px-3 py-4 transition-[opacity,background-color] duration-200 hover:bg-white/[0.03] sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:gap-x-4 sm:px-4",
        // Ticked rows recede: the point of the list becomes what is left to watch.
        watched && "opacity-60",
      )}
    >
      {/* Still image – 112–144px wide, so w300 covers it at 2x. */}
      <div className="relative col-start-1 row-start-1 aspect-video self-start overflow-hidden rounded-lg bg-surface-2 ring-1 ring-white/[0.06]">
        {episode.still_path ? (
          <Image
            src={getImageUrl(episode.still_path, "w300")}
            alt={episode.name}
            fill
            className="object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <span className="text-[0.6875rem] text-fg-subtle">
              {t("No image", "Bez obrázku")}
            </span>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="contents sm:col-start-2 sm:row-start-1 sm:block sm:min-w-0">
        <div className="col-start-2 row-start-1 min-w-0 self-center sm:self-auto">
          <div className="flex items-baseline gap-2">
            <span className="tabular shrink-0 text-xs font-semibold text-fg-subtle">
              E{String(episode.episode_number).padStart(2, "0")}
            </span>
            <p className="min-w-0 text-[0.9375rem] font-medium leading-snug text-fg">
              {episode.name}
            </p>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-subtle">
            {episode.air_date && (
              <span className={cn("flex items-center gap-1", !aired && "text-info")}>
                <Calendar className="size-3.5" aria-hidden="true" />
                {aired
                  ? formatDate(episode.air_date, locale)
                  : t(
                      `Airs ${formatDate(episode.air_date, locale)}`,
                      `Premiéra ${formatDate(episode.air_date, locale)}`,
                    )}
              </span>
            )}
            {episode.runtime && (
              <span className="flex items-center gap-1">
                <Clock className="size-3.5" aria-hidden="true" />
                {episode.runtime}
                {t("m", " min")}
              </span>
            )}
            {episode.vote_average > 0 && (
              <span className="tabular flex items-center gap-1 font-medium text-fg-muted">
                <StarIcon className="size-3.5 fill-accent text-accent" aria-hidden="true" />
                {formatRating(episode.vote_average, locale)}
              </span>
            )}
          </div>
        </div>

        {hasOverview && (
          <p className="col-span-3 row-start-2 mt-3 line-clamp-3 text-[0.8125rem] leading-relaxed text-fg-muted sm:mt-2 sm:max-w-2xl">
            {episode.overview}
          </p>
        )}
      </div>

      {/* Watched toggle – withheld for episodes that have not aired, where the
          only thing it could record is a mistake. */}
      {aired && (
        <button
          onClick={async () => {
            if (saving.current || !checkProfile()) return;
            saving.current = true;
            setIsSaving(true);
            try {
              // Save the state promised by this button, even if another tab has
              // already saved it and its storage event has not arrived yet.
              if (
                !(await setSeasonWatched(
                  show,
                  episode.season_number,
                  [episode.episode_number],
                  !watched,
                ))
              ) {
                toast.showToast(storageRefusedMessage(locale), "error");
              }
            } finally {
              saving.current = false;
              setIsSaving(false);
            }
          }}
          disabled={isSaving}
          aria-pressed={watched}
          aria-label={
            watched
              ? t(
                  `Mark ${label} as not watched`,
                  `Označit ${label} jako nezhlédnutou`,
                )
              : t(
                  `Mark ${label} as watched`,
                  `Označit ${label} jako zhlédnutou`,
                )
          }
          title={
            watched
              ? t("Watched", "Zhlédnuto")
              : t("Mark as watched", "Označit jako zhlédnutou")
          }
          className={cn(
            "col-start-3 row-start-1 grid size-10 shrink-0 place-items-center self-center rounded-full transition-colors duration-200 disabled:cursor-wait disabled:opacity-60",
            watched
              ? "bg-success-soft text-success hover:bg-success/20"
              : "text-fg-subtle ring-1 ring-inset ring-line hover:bg-white/[0.08] hover:text-fg",
          )}
        >
          {watched ? (
            <CircleCheck className="size-6" aria-hidden="true" />
          ) : (
            <Circle className="size-6" aria-hidden="true" />
          )}
        </button>
      )}
    </div>
  );
}

function SeasonRow({
  season,
  show,
  today,
  checkProfile,
}: {
  season: Season;
  show: ShowRef;
  today: string;
  checkProfile: () => boolean;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const [details, setDetails] = useState<SeasonDetails | null>(null);
  const [error, setError] = useState(false);
  const [isPending, startTransition] = useTransition();
  const { watchedInSeason, setSeasonWatched } = useEpisodeProgress();
  const locale = useLocale();
  const t = useT();
  const saving = useRef(false);
  const [isSaving, setIsSaving] = useState(false);

  const watched = watchedInSeason(show.tvId, season.season_number);
  // Capped because a season renumbered on TMDB would otherwise read "11 / 10".
  const watchedCount = Math.min(watched.length, season.episode_count);
  const progressPercent =
    season.episode_count > 0 ? (watchedCount / season.episode_count) * 100 : 0;

  // Only episodes that exist and have aired can be bulk-ticked, so this needs
  // the loaded season rather than just the count in the header.
  const airedEpisodeNumbers = useMemo(
    () =>
      (details?.episodes ?? [])
        .filter((episode) => hasAired(episode, today))
        .map((episode) => episode.episode_number),
    [details, today],
  );
  const allAiredWatched =
    airedEpisodeNumbers.length > 0 &&
    airedEpisodeNumbers.every((episode) => watched.includes(episode));

  function toggle() {
    if (!open && !details) {
      // Cleared before the attempt rather than only set after it. A failure left
      // the flag standing for the life of the page, and re-opening the season
      // retries – so a load that went through the second time rendered its
      // episodes underneath a "Failed to load episodes." that would never leave,
      // and the "Loading episodes…" line below never appeared at all, because it
      // is conditioned on the same flag.
      setError(false);

      startTransition(async () => {
        const data = await fetchSeasonDetails(show.tvId, season.season_number);
        if (data) {
          setDetails(data);
        } else {
          setError(true);
        }
      });
    }
    setOpen((v) => !v);
  }

  const complete = watchedCount > 0 && watchedCount === season.episode_count;

  return (
    <div
      className={cn(
        "panel overflow-hidden transition-colors duration-200",
        open && "border-line-strong",
      )}
    >
      {/* Season header — always visible.
          The heading holds the button rather than the other way round: a
          heading inside a button is invalid, and a screen reader's heading list
          lost every season. The button's ::after is stretched over the whole
          header (`relative` here), so the entire row still toggles on click as
          it did when the row itself was the button – while the year, progress
          bar and overview are read as text rather than folded into the button's
          name. */}
      <div className="relative flex w-full gap-4 p-3 text-left transition-colors duration-200 hover:bg-white/[0.03] sm:p-4">
        {/* Hidden from the accessibility tree, because the heading beside it
            already says which season this is – but the image itself is named:
            a crawler reads `alt` whether or not anything announces it, and
            Bing reports an empty one as missing. */}
        <div
          className="relative aspect-2/3 w-14 shrink-0 self-start overflow-hidden rounded-lg bg-surface-2 ring-1 ring-white/[0.06]"
          aria-hidden="true"
        >
          {season.poster_path ? (
            // 56px wide, so w154 still covers a 2x screen.
            <Image
              src={getImageUrl(season.poster_path, "w154")}
              alt={`${show.name} – ${season.name}`}
              fill
              className="object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <span className="px-1 text-center text-[0.625rem] leading-tight text-fg-subtle">
                {t("No image", "Bez obrázku")}
              </span>
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1 self-center">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3 className="text-base font-semibold text-fg sm:text-lg">
              <button
                type="button"
                onClick={toggle}
                aria-expanded={open}
                aria-controls={panelId}
                className="rounded-lg text-left after:absolute after:inset-0 after:rounded-[1.1875rem] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-accent"
              >
                {season.name}
              </button>
            </h3>
            {season.vote_average > 0 && (
              <span className="tabular flex items-center gap-1 text-sm font-medium text-fg-muted">
                <StarIcon className="size-3.5 fill-accent text-accent" aria-hidden="true" />
                {formatRating(season.vote_average, locale)}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm text-fg-subtle">
            {locale === "cs" ? (
              formatCount(season.episode_count, locale, EPISODES)
            ) : (
              <>
                {season.episode_count} episode
                {season.episode_count !== 1 ? "s" : ""}
              </>
            )}
            {season.air_date && (
              <> · {releaseYear(season.air_date)}</>
            )}
          </p>

          {/* Progress – only once there is progress to report, so an untouched
              show is not covered in empty bars. */}
          {watchedCount > 0 && (
            <div className="mt-2.5 flex items-center gap-3">
              <div
                className="h-1.5 max-w-48 flex-1 overflow-hidden rounded-full bg-white/10"
                role="progressbar"
                aria-valuenow={watchedCount}
                aria-valuemin={0}
                aria-valuemax={season.episode_count}
                aria-label={t(
                  `${season.name} progress`,
                  `${season.name} – postup`,
                )}
              >
                <div
                  className={cn(
                    "h-full rounded-full transition-[width] duration-500 ease-[var(--ease-out-expo)]",
                    complete ? "bg-success" : "bg-accent",
                  )}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className="tabular shrink-0 text-xs font-medium text-fg-subtle">
                {watchedCount === season.episode_count ? (
                  <span className="inline-flex items-center gap-1 text-success">
                    <Check className="size-3.5" aria-hidden="true" />
                    {t("Completed", "Dokončeno")}
                  </span>
                ) : (
                  <>
                    {watchedCount} / {season.episode_count}
                  </>
                )}
              </span>
            </div>
          )}

          {season.overview && (
            <p className="mt-2 line-clamp-2 max-w-3xl text-sm leading-relaxed text-fg-muted">
              {season.overview}
            </p>
          )}
        </div>
        {/* Decoration: the button's aria-expanded is what announces the state. */}
        <div
          className={cn(
            "grid size-9 shrink-0 place-items-center self-center rounded-full bg-white/[0.06] text-fg-muted ring-1 ring-inset ring-line transition-colors duration-200",
            open && "bg-white/[0.1] text-fg",
          )}
          aria-hidden="true"
        >
          {isPending ? (
            <div className="size-4 animate-spin rounded-full border-2 border-fg-subtle border-t-transparent" />
          ) : (
            <ChevronDown
              className={cn(
                "size-5 transition-transform duration-300 ease-[var(--ease-out-expo)]",
                open && "rotate-180",
              )}
            />
          )}
        </div>
      </div>

      {/* Episodes list. The container stays mounted (hidden while shut) so the
          header's aria-controls always names an element that exists. */}
      <div id={panelId} hidden={!open} className="border-t border-line">
        {open && (
          <>
            {error && (
              <p className="m-3 rounded-2xl bg-danger-soft px-4 py-3 text-center text-sm text-danger sm:m-4">
                {t("Failed to load episodes.", "Epizody se nepodařilo načíst.")}
              </p>
            )}
            {!error && !details && isPending && (
              <p className="flex items-center justify-center gap-2.5 py-8 text-sm text-fg-subtle">
                <span
                  className="size-4 animate-spin rounded-full border-2 border-fg-subtle border-t-transparent"
                  aria-hidden="true"
                />
                {t("Loading episodes…", "Načítání epizod…")}
              </p>
            )}
            {details && details.episodes.length === 0 && (
              <p className="py-8 text-center text-sm text-fg-subtle">
                {t("No episodes available yet.", "Epizody zatím nejsou k dispozici.")}
              </p>
            )}

            {/* Bulk toggle lives here rather than in the header, whose whole
                surface is the open/close button's stretched click target – a
                second control there would sit underneath it. */}
            {airedEpisodeNumbers.length > 0 && (
              <div className="flex justify-end border-b border-line px-3 py-3 sm:px-4">
                <button
                  onClick={async () => {
                    if (saving.current || !checkProfile()) return;
                    saving.current = true;
                    setIsSaving(true);
                    try {
                      if (
                        !(await setSeasonWatched(
                          show,
                          season.season_number,
                          airedEpisodeNumbers,
                          !allAiredWatched,
                        ))
                      ) {
                        toast.showToast(storageRefusedMessage(locale), "error");
                      }
                    } finally {
                      saving.current = false;
                      setIsSaving(false);
                    }
                  }}
                  disabled={isSaving}
                  className="btn btn-secondary btn-sm h-auto min-h-9 whitespace-normal py-2 text-left leading-snug disabled:cursor-wait"
                >
                  <Check
                    className={cn("size-4", allAiredWatched ? "text-fg-subtle" : "text-success")}
                    aria-hidden="true"
                  />
                  {allAiredWatched
                    ? t("Unmark all", "Zrušit označení všech")
                    : locale === "cs"
                      ? `Označit odvysílané jako zhlédnuté (${airedEpisodeNumbers.length})`
                      : `Mark ${airedEpisodeNumbers.length} aired as watched`}
                </button>
              </div>
            )}

            {details && details.episodes.length > 0 && (
              <div className="divide-y divide-line">
                {details.episodes.map((ep) => (
                  <EpisodeRow
                    key={ep.id}
                    episode={ep}
                    show={show}
                    today={today}
                    checkProfile={checkProfile}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function TVSeasons({
  seasons,
  tvId,
  showName,
  posterPath,
}: TVSeasonsProps) {
  const { watchedCount, profileId } = useEpisodeProgress();
  const { checkProfile } = useProfileGuard();
  const locale = useLocale();
  const t = useT();

  const regularSeasons = seasons.filter((s) => s.season_number > 0);
  const specials = seasons.filter((s) => s.season_number === 0);
  const sorted = [...regularSeasons, ...specials];

  // Rebuilt only when the show changes: it is handed to every episode row, and a
  // fresh object each render would churn their callbacks for nothing.
  const show = useMemo<ShowRef>(
    () => ({ tvId, name: showName, posterPath }),
    [tvId, showName, posterPath],
  );
  const today = useLocalDay();
  const totalWatched = watchedCount(tvId);

  if (sorted.length === 0) return null;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 sm:mb-6">
        <h2 className="section-title">{t("Seasons", "Řady")}</h2>
        {totalWatched > 0 && (
          <p className="inline-flex items-center gap-1.5 text-sm text-fg-subtle">
            <Check className="size-4 text-success" aria-hidden="true" />
            {locale === "cs" ? (
              <>Zhlédnuto: {formatCount(totalWatched, locale, EPISODES)}</>
            ) : (
              <>
                {totalWatched} episode{totalWatched !== 1 ? "s" : ""} watched
              </>
            )}
          </p>
        )}
      </div>
      <div className="space-y-3">
        {sorted.map((season) => (
          <SeasonRow
            key={season.id}
            season={season}
            show={show}
            today={today}
            checkProfile={() => checkProfile(profileId)}
          />
        ))}
      </div>
    </div>
  );
}
