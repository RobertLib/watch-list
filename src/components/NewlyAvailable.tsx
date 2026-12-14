"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "@/i18n/Link";
import { ArrowRight, Clapperboard, MonitorPlay, Tv, X } from "lucide-react";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { useWatched } from "@/contexts/WatchedContext";
import { useSettings } from "@/hooks/useSettings";
import { useAsyncData } from "@/hooks/useAsyncData";
import { getRegionCode } from "@/lib/region";
import {
  NEW_FOR_DAYS,
  formatArrivalDay,
  isTrackedRegion,
  loadArrivalIndex,
  newlyAvailable,
} from "@/lib/newly-available";
import { getImageUrl } from "@/lib/tmdb-image";
import { mediaHref, streamingHref } from "@/lib/routes";
import { cn, createSlug } from "@/lib/utils";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatNumber, pluralForm } from "@/i18n/format";

/**
 * "Newly streaming from your watchlist": the saved titles a service added over
 * the last thirty days (`newly-available.ts`), each with where and since when.
 *
 * Like "since you were last here", it renders nothing when there is nothing to
 * say – a region the build does not track, a list with nothing new on it – and
 * a failed load is silence too: nothing else on the page waits on it.
 */
export function NewlyAvailable({ className }: { className?: string }) {
  const { watchlist, isLoading: isWatchlistLoading } = useWatchlist();
  const { isWatched } = useWatched();
  const { region, selectedProviderIds } = useSettings();
  const locale = useLocale();
  const t = useT();
  const [dismissed, setDismissed] = useState(false);

  const regionCode = getRegionCode(region);
  const wanted = isTrackedRegion(regionCode) && watchlist.length > 0;
  const { data: index } = useAsyncData(
    (signal) => (wanted ? loadArrivalIndex(regionCode, signal) : Promise.resolve(null)),
    [regionCode, wanted],
  );

  if (dismissed || isWatchlistLoading || !index) return null;
  const titles = newlyAvailable(index, watchlist, selectedProviderIds, (item) =>
    isWatched(item.id, item.mediaType),
  );
  if (titles.length === 0) return null;

  const count = titles.length;
  const mine = selectedProviderIds.length > 0;

  return (
    <section
      aria-labelledby="newly-available-heading"
      className={cn(
        "panel relative isolate overflow-hidden p-5 shadow-[var(--shadow-card)] sm:p-6",
        className,
      )}
    >
      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
            <MonitorPlay className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 pt-0.5">
            <h2
              id="newly-available-heading"
              className="font-display text-2xl leading-tight tracking-[-0.01em] text-fg sm:text-[1.75rem]"
            >
              {t("Newly streaming from your watchlist", "Nově ke streamování z vašeho seznamu")}
            </h2>
            <p className="mt-1 text-sm text-fg-muted">
              {locale === "cs"
                ? // The verb agrees with the count: přibyl 1 titul, přibyly 2
                  // tituly, přibylo 5 titulů.
                  `Za posledních ${NEW_FOR_DAYS} dní ${pluralForm(count, locale, {
                    en: ["", ""],
                    cs: ["přibyl", "přibyly", "přibylo"],
                  })} ${mine ? "na vaše služby" : "na streamovací služby"} ${formatNumber(count, locale)} ${pluralForm(count, locale, {
                    en: ["", ""],
                    cs: ["titul", "tituly", "titulů"],
                  })} z vašeho seznamu.`
                : `${count} title${count === 1 ? "" : "s"} on your list came to ${
                    mine ? "your services" : "a streaming service"
                  } in the last ${NEW_FOR_DAYS} days.`}{" "}
              <Link
                href={streamingHref()}
                prefetch={false}
                className="inline-flex items-center gap-1 font-medium text-fg transition-colors hover:text-accent"
              >
                {t("Everything new", "Všechny novinky")}
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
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

      <ul className="-mx-5 -my-2 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto overscroll-x-contain px-5 py-2 scrollbar-hide sm:-mx-6 sm:scroll-px-6 sm:gap-4 sm:px-6">
        {titles.map(({ item, day, platforms }) => (
          <li key={`${item.mediaType}-${item.id}`} className="w-28 shrink-0 snap-start sm:w-32">
            <Link
              href={mediaHref(item.mediaType, createSlug(item.title, item.id))}
              prefetch={false}
              className="group block rounded-xl"
            >
              <div className="relative aspect-2/3 overflow-hidden rounded-xl bg-surface-2 shadow-[var(--shadow-card)] ring-1 ring-inset ring-white/[0.06] transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:-translate-y-1">
                {item.posterPath ? (
                  <Image
                    src={getImageUrl(item.posterPath, "w185")}
                    alt={item.title}
                    fill
                    className="poster-zoom"
                  />
                ) : (
                  <div className="grid h-full place-items-center text-fg-subtle">
                    {item.mediaType === "tv" ? (
                      <Tv className="size-6" aria-hidden="true" />
                    ) : (
                      <Clapperboard className="size-6" aria-hidden="true" />
                    )}
                  </div>
                )}
              </div>
              <p className="mt-2.5 line-clamp-2 px-0.5 text-[0.8125rem] font-medium leading-snug text-fg transition-colors group-hover:text-accent">
                {item.title}
              </p>
              <p className="mt-0.5 line-clamp-2 px-0.5 text-[0.6875rem] text-fg-subtle">
                {platforms.map((platform) => platform.name).join(", ")}
                {" · "}
                <span className="tabular">{formatArrivalDay(day, locale)}</span>
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
