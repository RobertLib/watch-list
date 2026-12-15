"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "@/i18n/Link";
import { ArrowRight, X } from "lucide-react";
import { StarIcon } from "@/components/icons";
import { getTitlesResolutionByRefs } from "@/lib/api";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { ShareListButton } from "@/components/ShareListButton";
import { useRatings } from "@/hooks/useRatings";
import { useProfileGuard } from "@/hooks/useProfileGuard";
import { useWatched } from "@/contexts/WatchedContext";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { toast } from "@/components/Toast";
import { storageRefusedMessage } from "@/lib/media-list";
import {
  MAX_RATED_SHOWN,
  RATED_SORT_LABELS,
  ratedRefs,
  sortRated,
  summarizeRated,
  type RatedRef,
  type RatedSort,
} from "@/lib/rated-view";
import { getImageUrl } from "@/lib/tmdb-image";
import { createSlug, mediaItemKey } from "@/lib/utils";
import type { MediaItem } from "@/types/tmdb";
import { mediaHref } from "@/lib/routes";
import { formatTmdbDate } from "@/lib/dates";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount, formatNumber } from "@/i18n/format";

/** "1. 5. 2024" – the day a score was given, the way a Czech reader writes it. */
const CS_RATED_DATE: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "numeric",
  year: "numeric",
};

/**
 * Everything the viewer has scored, with the score.
 *
 * Built from the ratings store rather than from the watchlist. Scoring a title
 * marks it watched, but nothing clears the score when it leaves that list again –
 * emptying the watched tab, or restoring a backup taken at a different moment,
 * both leave scores behind. Reading the watched list would quietly hide exactly
 * those, which is the failure this page exists to fix.
 *
 * Saved lists supply names and posters offline. TMDB enriches those summaries
 * when it answers; a score whose title is no longer saved still has its own row.
 */
export function RatedTitles() {
  const { ratings, unrate, profileId } = useRatings();
  const { checkProfile } = useProfileGuard();
  const locale = useLocale();
  const t = useT();
  const { watched } = useWatched();
  const { watchlist } = useWatchlist();
  const [sort, setSort] = useState<RatedSort>("score");
  const [cards, setCards] = useState<Record<string, MediaItem>>({});
  // The scores themselves are in this browser and are never at risk; it is only
  // the posters and titles that come from TMDB. Saying so is the point of
  // separating this from an empty page – otherwise a failed load looks exactly
  // like a ratings store that has been wiped.
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [removing, setRemoving] = useState<Set<string>>(new Set());
  const pendingRemovals = useRef(new Set<string>());

  const refs = useMemo(() => ratedRefs(ratings), [ratings]);
  const sorted = useMemo(
    () => sortRated(refs, sort).slice(0, MAX_RATED_SHOWN),
    [refs, sort],
  );
  const summary = useMemo(() => summarizeRated(refs), [refs]);
  const savedTitles = useMemo(
    () =>
      Object.fromEntries(
        [...watchlist, ...watched].map((item) => [
          mediaItemKey(item.id, item.mediaType),
          item,
        ]),
      ),
    [watchlist, watched],
  );

  // Resolve the displayed slice. Keying on its ids keeps re-scoring or reordering
  // the same titles from re-fetching every card.
  const lookupKey = useMemo(
    () =>
      sorted
        .map((ref) => mediaItemKey(ref.id, ref.mediaType))
        .sort()
        .join(","),
    [sorted],
  );

  useEffect(() => {
    // Scores render independently of this enrichment, including while a
    // request is pending or offline. Nothing rated means nothing to fetch.
    if (lookupKey === "") return;

    let isCurrent = true;
    // Up to two hundred reads. Leaving the page, or a new slice superseding
    // this one, releases whichever of them nothing else is still waiting on.
    const controller = new AbortController();

    (async () => {
      try {
        const { items, failedRefs } = await getTitlesResolutionByRefs(
          lookupKey.split(",").map((key) => {
            const [mediaType, id] = key.split("-");
            return { id: Number(id), mediaType };
          }),
          controller.signal,
        );

        if (!isCurrent) return;

        // A retry can fail on a title that answered before. Keep that name and
        // poster while merging any newly resolved titles into the displayed set.
        setCards((previous) => ({
          ...previous,
          ...Object.fromEntries(
            items.map((item) => [
              mediaItemKey(item.id, item.media_type),
              item,
            ]),
          ),
        }));
        setFailed(failedRefs.length > 0);
      } catch (error) {
        if (!isCurrent || controller.signal.aborted) return;
        console.error("Error loading rated titles:", error);
        setFailed(true);
      }
    })();

    return () => {
      isCurrent = false;
      controller.abort();
    };
  }, [lookupKey, attempt]);

  if (refs.length === 0) return <NothingRated />;

  return (
    <div className="space-y-6">
      {failed && (
        <div className="panel">
          <LoadFailureNotice
            compact
            title={t("Could not load title details", "Podrobnosti titulů se nepodařilo načíst")}
            description={t(
              "Your saved scores are shown below. Names and posters are shown where available. Check your connection and try again.",
              "Vaše uložená hodnocení najdete níže, názvy a plakáty u nich tam, kde jsou k dispozici. Zkontrolujte připojení a zkuste to znovu.",
            )}
            onRetry={() => setAttempt((n) => n + 1)}
          />
        </div>
      )}

      {summary.average !== null && (
        <ScoreOverview refs={refs} average={summary.average} />
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 pt-2">
        {locale === "cs" ? (
          <p className="text-sm text-fg-muted tabular sm:text-base">
            {formatCount(summary.total, locale, {
              en: ["rated", "rated"],
              cs: ["ohodnocený titul", "ohodnocené tituly", "ohodnocených titulů"],
            })}
            {summary.series > 0 &&
              ` · ${formatCount(summary.films, locale, {
                en: ["film", "films"],
                cs: ["film", "filmy", "filmů"],
              })}, ${formatCount(summary.series, locale, {
                en: ["series", "series"],
                cs: ["seriál", "seriály", "seriálů"],
              })}`}
            {summary.average !== null &&
              ` · průměrně dáváte ${formatNumber(summary.average, locale, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}`}
          </p>
        ) : (
          <p className="text-sm text-fg-muted tabular sm:text-base">
            {summary.total} rated
            {summary.series > 0 &&
              ` · ${summary.films} film${summary.films === 1 ? "" : "s"}, ${
                summary.series
              } series`}
            {summary.average !== null &&
              ` · you average ${summary.average.toFixed(1)}`}
          </p>
        )}

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <label htmlFor="rated-sort" className="sr-only">
            {t("Order", "Řazení")}
          </label>
          <select
            id="rated-sort"
            value={sort}
            onChange={(event) => setSort(event.target.value as RatedSort)}
            className="field h-10 min-w-0 flex-1 text-sm sm:w-auto sm:flex-none [&>option]:bg-surface-2"
          >
            {(Object.keys(RATED_SORT_LABELS) as RatedSort[]).map((option) => (
              <option key={option} value={option}>
                {RATED_SORT_LABELS[option][locale]}
              </option>
            ))}
          </select>

          <ShareListButton
            items={sorted.map((ref) => ({
              id: ref.id,
              mediaType: ref.mediaType,
            }))}
            defaultTitle={t("Films I have rated", "Moje hodnocení")}
          />
        </div>
      </div>

      <ul className="panel divide-y divide-line overflow-hidden">
        {sorted.map((ref) => {
          const key = mediaItemKey(ref.id, ref.mediaType);
          const card = cards[key];
          const saved = savedTitles[key];
          // A title TMDB no longer knows still has a score, and hiding the row
          // would make the count above look wrong.
          const title =
            card?.title ?? saved?.title ?? t(`Title ${ref.id}`, `Titul ${ref.id}`);
          const posterPath = card?.poster_path ?? saved?.posterPath;
          const releaseDate = card?.release_date ?? saved?.releaseDate;

          return (
            <li
              key={key}
              className="group flex items-center gap-3 px-3 py-3 transition-colors hover:bg-white/[0.03] sm:gap-4 sm:px-4"
            >
              <Link
                href={mediaHref(ref.mediaType, createSlug(title, ref.id))}
                prefetch={false}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-lg sm:gap-4"
              >
                <div className="relative aspect-[2/3] w-11 shrink-0 overflow-hidden rounded-lg bg-surface-2 ring-1 ring-inset ring-white/[0.06] sm:w-12">
                  {posterPath && (
                    <Image
                      src={getImageUrl(posterPath, "w185")}
                      alt=""
                      fill
                      className="object-cover"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[0.9375rem] font-medium text-fg transition-colors group-hover:text-accent">
                    {title}
                  </p>
                  <p className="mt-0.5 text-[0.8125rem] text-fg-subtle tabular">
                    {ref.mediaType === "movie" ? "Film" : t("Series", "Seriál")}
                    {releaseDate && ` · ${releaseDate.slice(0, 4)}`}
                    {ref.ratedAt &&
                      (locale === "cs"
                        ? ` · ohodnoceno ${
                            formatTmdbDate(ref.ratedAt.slice(0, 10), CS_RATED_DATE, locale) ??
                            ref.ratedAt.slice(0, 10)
                          }`
                        : ` · rated ${ref.ratedAt.slice(0, 10)}`)}
                  </p>
                </div>
              </Link>

              {/* The score is the point of the row, so it is the largest thing in
                  it: the visitor's own number, in the accent ratings carry. */}
              <span className="flex shrink-0 items-center gap-1.5">
                <StarIcon className="size-4 fill-accent text-accent" aria-hidden="true" />
                <span className="w-7 font-display text-[1.75rem] leading-none text-accent tabular">
                  {ref.rating}
                </span>
              </span>

              <button
                onClick={async () => {
                  if (pendingRemovals.current.has(key) || !checkProfile(profileId)) return;
                  pendingRemovals.current.add(key);
                  setRemoving(new Set(pendingRemovals.current));
                  try {
                    if (!(await unrate(ref.id, ref.mediaType)) && checkProfile(profileId)) {
                      toast.showToast(
                        storageRefusedMessage(locale),
                        "error",
                      );
                    }
                  } finally {
                    pendingRemovals.current.delete(key);
                    setRemoving(new Set(pendingRemovals.current));
                  }
                }}
                disabled={removing.has(key)}
                aria-label={t(
                  `Remove your score for ${title}`,
                  `Odebrat vaše hodnocení titulu ${title}`,
                )}
                className="btn btn-ghost btn-icon h-10 shrink-0 text-fg-subtle hover:bg-danger-soft hover:text-danger"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>

      {refs.length > MAX_RATED_SHOWN && (
        <p className="text-sm text-fg-subtle">
          {locale === "cs" ? (
            <>
              Zobrazujeme prvních {formatNumber(MAX_RATED_SHOWN, locale)} z{" "}
              {formatNumber(refs.length, locale)}. Každý titul stojí jeden dotaz,
              a tak stránka končí tady.
            </>
          ) : (
            <>
              Showing the first {MAX_RATED_SHOWN} of {refs.length}. Each one costs a
              lookup, so the page stops there.
            </>
          )}
        </p>
      )}
    </div>
  );
}

/**
 * The visitor's average, large, beside how their scores spread from one to ten.
 *
 * The bars are drawn from the same scores as the rows below and carry no
 * numbers of their own – the summary line under them says it in words.
 */
function ScoreOverview({
  refs,
  average,
}: {
  refs: RatedRef[];
  average: number;
}) {
  const locale = useLocale();
  const t = useT();
  const buckets = Array.from({ length: 10 }, () => 0);
  for (const ref of refs) {
    const score = Math.min(10, Math.max(1, Math.round(ref.rating)));
    buckets[score - 1] += 1;
  }
  const tallest = Math.max(...buckets, 1);

  return (
    <div className="panel relative grid gap-7 overflow-hidden p-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-end sm:gap-12 sm:p-7">
      <div
        className="pointer-events-none absolute -left-20 -top-24 size-64 rounded-full bg-accent/10 blur-3xl"
        aria-hidden="true"
      />
      <div className="relative">
        <p className="text-sm font-medium text-fg-subtle">
          {t("Your average", "Váš průměr")}
        </p>
        <p className="mt-2 flex items-baseline gap-1.5">
          <span className="font-display text-7xl leading-[0.85] text-accent tabular">
            {formatNumber(average, locale, {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            })}
          </span>
          <span className="text-lg font-medium text-fg-subtle">/ 10</span>
        </p>
      </div>

      {/* How the scores spread: one bar per point of the scale. */}
      <div className="relative" aria-hidden="true">
        <div className="flex h-28 items-end gap-1.5 sm:h-32 sm:gap-2">
          {buckets.map((count, index) => (
            <div
              key={index}
              className="flex h-full flex-1 items-end rounded-md bg-white/[0.04]"
            >
              <div
                className={
                  count > 0
                    ? "w-full rounded-md bg-accent/80 transition-[height] duration-700 ease-[var(--ease-out-expo)]"
                    : "w-full"
                }
                style={{ height: count > 0 ? `${Math.max(8, (count / tallest) * 100)}%` : 0 }}
              />
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-xs font-medium text-fg-subtle tabular">
          <span>1</span>
          <span>10</span>
        </div>
      </div>
    </div>
  );
}

function NothingRated() {
  const t = useT();
  return (
    <div className="flex flex-col items-center py-16 text-center sm:py-20">
      <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-surface-2 text-fg-subtle">
        <StarIcon className="size-6" aria-hidden="true" />
      </div>
      <h2 className="text-xl font-semibold text-fg">
        {t("You have not rated anything", "Zatím jste nic neohodnotili")}
      </h2>
      <p className="mt-2 max-w-md leading-relaxed text-fg-muted">
        {t(
          "Score anything out of ten from its page. Your scores stay in this browser, show up here, and pull your recommendations towards what you actually liked.",
          "Cokoli můžete ohodnotit na jeho stránce, na stupnici do deseti. Hodnocení zůstávají v tomto prohlížeči, objeví se tady a posunou vaše doporučení k tomu, co se vám opravdu líbilo.",
        )}
      </p>
      <div className="mt-7 flex flex-col gap-3 sm:flex-row">
        <Link href="/rate" prefetch={false} className="btn btn-primary">
          {t("Rate a few you have seen", "Ohodnotit pár známých titulů")}
          <ArrowRight className="size-[18px]" aria-hidden="true" />
        </Link>
        <Link href="/" prefetch={false} className="btn btn-ghost">
          {t("Discover Content", "Procházet filmy a seriály")}
        </Link>
      </div>
    </div>
  );
}
