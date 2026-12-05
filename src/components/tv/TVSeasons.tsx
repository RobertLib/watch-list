"use client";

import { useId, useMemo, useRef, useState, useTransition } from "react";
import Image from "next/image";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Circle,
  CircleCheck,
  Clock,
  Calendar,
  Star,
} from "lucide-react";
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
        "flex gap-3 py-3 border-b border-gray-700/50 last:border-0",
        // Ticked rows recede: the point of the list becomes what is left to watch.
        watched && "opacity-60",
      )}
    >
      {/* Still image – 112–144px wide, so w300 covers it at 2x. */}
      <div className="relative w-28 sm:w-36 shrink-0 rounded overflow-hidden bg-gray-700 aspect-video self-start">
        {episode.still_path ? (
          <Image
            src={getImageUrl(episode.still_path, "w300")}
            alt={episode.name}
            fill
            className="object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="text-gray-500 text-xs">
              {t("No image", "Bez obrázku")}
            </span>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start gap-2 flex-wrap">
          <span className="text-gray-500 text-xs font-mono shrink-0 mt-0.5">
            E{String(episode.episode_number).padStart(2, "0")}
          </span>
          <p className="font-medium text-white text-sm leading-tight flex-1">
            {episode.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-gray-400">
          {episode.air_date && (
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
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
              <Clock className="w-3 h-3" />
              {episode.runtime}
              {t("m", " min")}
            </span>
          )}
          {episode.vote_average > 0 && (
            <span className="flex items-center gap-1 text-yellow-400">
              <Star className="w-3 h-3 fill-current" />
              {formatRating(episode.vote_average, locale)}
            </span>
          )}
        </div>

        {hasOverview && (
          <p className="text-gray-400 text-xs mt-1.5 leading-relaxed">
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
            "shrink-0 self-center p-2 rounded-full transition-colors disabled:opacity-60 disabled:cursor-wait focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500",
            watched
              ? "text-green-400 hover:text-green-300"
              : "text-gray-500 hover:text-white hover:bg-white/10",
          )}
        >
          {watched ? (
            <CircleCheck className="w-6 h-6" aria-hidden="true" />
          ) : (
            <Circle className="w-6 h-6" aria-hidden="true" />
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

  return (
    <div className="bg-gray-800 rounded-lg overflow-hidden">
      {/* Season header — always visible.
          The heading holds the button rather than the other way round: a
          heading inside a button is invalid, and a screen reader's heading list
          lost every season. The button's ::after is stretched over the whole
          header (`relative` here), so the entire row still toggles on click as
          it did when the row itself was the button – while the year, progress
          bar and overview are read as text rather than folded into the button's
          name. */}
      <div className="relative w-full flex gap-4 p-3 hover:bg-gray-750 transition-colors text-left">
        {/* Hidden from the accessibility tree, because the heading beside it
            already says which season this is – but the image itself is named:
            a crawler reads `alt` whether or not anything announces it, and
            Bing reports an empty one as missing. */}
        <div
          className="relative w-14 h-20 shrink-0 rounded overflow-hidden"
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
            <div className="w-full h-full bg-gray-700 flex items-center justify-center">
              <span className="text-gray-500 text-xs text-center px-1">
                {t("No image", "Bez obrázku")}
              </span>
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-white">
              <button
                type="button"
                onClick={toggle}
                aria-expanded={open}
                aria-controls={panelId}
                className="text-left rounded-lg focus:outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-blue-500"
              >
                {season.name}
              </button>
            </h3>
            {season.vote_average > 0 && (
              <span className="text-yellow-400 text-sm flex items-center gap-0.5">
                <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                {formatRating(season.vote_average, locale)}
              </span>
            )}
          </div>
          <p className="text-gray-400 text-sm mt-0.5">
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
            <div className="mt-2 flex items-center gap-2">
              <div
                className="h-1.5 flex-1 max-w-40 rounded-full bg-gray-700 overflow-hidden"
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
                  className="h-full rounded-full bg-green-500 transition-[width] duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className="text-xs text-gray-400 shrink-0">
                {watchedCount === season.episode_count ? (
                  <span className="text-green-400">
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
            <p className="text-gray-300 text-sm mt-1 line-clamp-2">
              {season.overview}
            </p>
          )}
        </div>
        {/* Decoration: the button's aria-expanded is what announces the state. */}
        <div className="shrink-0 self-center text-gray-400 pl-2" aria-hidden="true">
          {isPending ? (
            <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
          ) : open ? (
            <ChevronUp className="w-5 h-5" />
          ) : (
            <ChevronDown className="w-5 h-5" />
          )}
        </div>
      </div>

      {/* Episodes list. The container stays mounted (hidden while shut) so the
          header's aria-controls always names an element that exists. */}
      <div id={panelId} hidden={!open} className="border-t border-gray-700 px-3">
        {open && (
          <>
            {error && (
              <p className="text-gray-400 text-sm py-4 text-center">
                {t("Failed to load episodes.", "Epizody se nepodařilo načíst.")}
              </p>
            )}
            {!error && !details && isPending && (
              <p className="text-gray-400 text-sm py-4 text-center">
                {t("Loading episodes…", "Načítání epizod…")}
              </p>
            )}
            {details && details.episodes.length === 0 && (
              <p className="text-gray-400 text-sm py-4 text-center">
                {t("No episodes available yet.", "Epizody zatím nejsou k dispozici.")}
              </p>
            )}

            {/* Bulk toggle lives here rather than in the header, whose whole
                surface is the open/close button's stretched click target – a
                second control there would sit underneath it. */}
            {airedEpisodeNumbers.length > 0 && (
              <div className="flex justify-end pt-3">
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
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-60 disabled:cursor-wait text-sm text-gray-200 hover:text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  {allAiredWatched
                    ? t("Unmark all", "Zrušit označení všech")
                    : locale === "cs"
                      ? `Označit odvysílané jako zhlédnuté (${airedEpisodeNumbers.length})`
                      : `Mark ${airedEpisodeNumbers.length} aired as watched`}
                </button>
              </div>
            )}

            {details &&
              details.episodes.map((ep) => (
                <EpisodeRow
                  key={ep.id}
                  episode={ep}
                  show={show}
                  today={today}
                  checkProfile={checkProfile}
                />
              ))}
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
    <div className="mt-8">
      <div className="flex items-baseline justify-between gap-4 mb-4">
        <h2 className="text-2xl font-bold text-white">{t("Seasons", "Řady")}</h2>
        {totalWatched > 0 && (
          <p className="text-sm text-gray-400">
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
