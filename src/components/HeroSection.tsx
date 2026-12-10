"use client";

import Image from "next/image";
import Link from "@/i18n/Link";
import { Flame } from "lucide-react";
import { StarIcon } from "@/components/icons";
import { MediaItem } from "@/types/tmdb";
import { tmdbApi } from "@/lib/tmdb";
import { tmdbDiscoverApi } from "@/lib/tmdb-discover";
import { HeroButtons } from "./HeroButtons";
import { HeroSkeleton } from "@/components/skeletons";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useSettingsKey } from "@/hooks/useSettings";
import { releaseYear } from "@/lib/dates";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatVoteAverage, mediaTypeLabel } from "./MediaCard";

interface HeroSectionContentProps {
  featuredItem: MediaItem;
}

function HeroSectionContent({ featuredItem }: HeroSectionContentProps) {
  const locale = useLocale();
  const t = useT();
  // w1280, not `original`: TMDB's originals are often 1920–3840px wide, and this
  // is the page's largest paint, so its weight is what the first view waits on.
  // The browser cannot be offered a choice of sizes – `next/image` drops
  // `srcSet` under `unoptimized` – and under two dark gradients 1280px is the
  // better trade even where a wide 2x screen could use more.
  const backdropUrl = tmdbApi.getImageUrl(featuredItem.backdrop_path, "w1280");
  const year = releaseYear(featuredItem.release_date);
  const rating = formatVoteAverage(featuredItem.vote_average, locale);
  const overview = featuredItem.overview?.trim();

  // Get the correct title for both movies and TV shows
  const title =
    featuredItem.title ||
    ("name" in featuredItem
      ? (featuredItem as { name: string }).name
      : t("Unknown Title", "Neznámý titul"));

  return (
    <section
      aria-label={t("Featured this week", "Tento týden v kurzu")}
      className="relative -mt-16 flex min-h-[min(78svh,52rem)] w-full overflow-hidden sm:min-h-[min(82svh,56rem)] lg:min-h-[min(88vh,60rem)]"
    >
      {/* Background Image */}
      <div className="grain absolute inset-0">
        <Image
          src={backdropUrl}
          alt={`${t("Featured backdrop for", "Obrázek na pozadí:")} ${title}`}
          fill
          className="animate-hero-zoom object-cover object-[center_20%]"
          preload
        />
        {/* Left fade for the text, bottom fade into the page, a top wash for
            the header that floats over it. */}
        <div className="absolute inset-0 bg-linear-to-r from-canvas via-canvas/70 to-canvas/0 sm:via-canvas/55 lg:w-3/4" />
        <div className="absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-canvas via-canvas/70 to-canvas/0" />
        <div className="absolute inset-x-0 top-0 h-40 bg-linear-to-b from-canvas/70 to-canvas/0" />
      </div>

      {/* Content */}
      <div className="relative flex w-full items-end pb-14 pt-28 sm:pb-20 lg:pb-24">
        <div className="page-container">
          <div className="max-w-2xl animate-fade-up">
            <p className="eyebrow mb-4 flex items-center gap-2">
              <Flame className="size-4" aria-hidden="true" />
              {t("Trending this week", "Tento týden v kurzu")}
            </p>

            {/* Title */}
            <h2 className="heading-display text-[2.75rem] text-fg drop-shadow-[0_2px_24px_rgb(0_0_0/0.5)] sm:text-6xl lg:text-7xl xl:text-[5.5rem]">
              {title}
            </h2>

            {/* Meta information */}
            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-fg-muted sm:text-base">
              {featuredItem.vote_average ? (
                <>
                  <div
                    className="flex items-center gap-1.5 font-semibold text-fg"
                    role="img"
                    aria-label={t(
                      `Rating: ${rating} out of 10 stars`,
                      `Hodnocení: ${rating} z 10 hvězdiček`,
                    )}
                  >
                    <StarIcon
                      className="size-4 fill-accent text-accent"
                      aria-hidden="true"
                    />
                    <span className="tabular">{rating}</span>
                  </div>
                  <span className="size-1 rounded-full bg-fg-subtle" aria-hidden="true" />
                </>
              ) : null}
              {year && (
                <>
                  <span className="tabular">{year}</span>
                  <span className="size-1 rounded-full bg-fg-subtle" aria-hidden="true" />
                </>
              )}
              <span className="tag h-6 px-2 text-xs text-fg">
                {mediaTypeLabel(featuredItem.media_type, t)}
              </span>
            </div>

            {/* Overview. Left out rather than left empty: TMDB answers a
                Czech request with `overview: ""` for every title nobody has
                translated, and an empty paragraph is just a gap. */}
            {overview && (
              <p className="mt-5 max-w-xl text-base leading-relaxed text-fg-muted line-clamp-3 sm:text-lg">
                {overview}
              </p>
            )}

            {/* Action Buttons */}
            <HeroButtons featuredItem={featuredItem} />
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * The title the banner features: the top of this week's trending, unless it
 * has no synopsis and one of the next few does.
 *
 * In English nearly every title has one. A Czech page asks TMDB in Czech,
 * which answers with an empty `overview` for each title nobody has translated
 * – and a banner is a title, its numbers and its pitch, so one of the five hottest
 * with a pitch beats the very hottest without. If none of them has one, the
 * first is featured anyway and the paragraph is left out.
 */
const FEATURE_CANDIDATES = 5;

function pickFeatured(results: MediaItem[]): MediaItem | null {
  return (
    results
      .slice(0, FEATURE_CANDIDATES)
      .find((item) => item.overview?.trim()) ??
    results[0] ??
    null
  );
}

/**
 * The top of the home page: whatever is trending hardest this week.
 *
 * It fetches trending itself rather than being handed it by the page, which used
 * to matter because the same list also feeds the carousel below. It still costs
 * one request: both go through the same URL, and the TMDB cache hands the second
 * caller the first one's promise.
 */
export function HeroSection() {
  const settingsKey = useSettingsKey();
  const t = useT();
  const { data, isLoading, error, reload } = useAsyncData(
    () => tmdbDiscoverApi.getTrending("all", "week"),
    [settingsKey],
  );

  const featuredItem = data ? pickFeatured(data.results) : null;

  if (isLoading) {
    return <HeroSkeleton />;
  }

  // The compact notice rather than the full-page one: the rows below the banner
  // fetch separately and may well have arrived, so this reports the banner's own
  // failure without claiming the page is empty. It is also the only visible sign
  // when TMDB is unreachable altogether – the carousels below leave themselves
  // out in silence.
  if (error) {
    return (
      <LoadFailureNotice
        title={t(
          "Could not load what's trending",
          "Trendy se nepodařilo načíst",
        )}
        description={t(
          "TMDB did not answer. Your watchlist and everything saved in this browser are unaffected.",
          "TMDB neodpovídá. Vašeho seznamu ani ničeho dalšího uloženého v tomto prohlížeči se to nedotkne.",
        )}
        onRetry={reload}
        compact
      />
    );
  }

  if (!featuredItem) {
    return (
      <div className="page-container py-16 text-center">
        <h2 className="section-title mb-3">
          {t(
            "No titles match your settings",
            "Vašemu nastavení neodpovídá žádný titul",
          )}
        </h2>
        <p className="mx-auto max-w-md text-fg-muted">
          {t(
            "No movies or series were found for your region and streaming preferences. Review your settings to broaden the catalogue.",
            "Pro váš region a vybrané streamovací služby jsme nenašli žádné filmy ani seriály. Upravte nastavení, ať je z čeho vybírat.",
          )}
        </p>
        <Link
          href="/profile"
          prefetch={false}
          className="btn btn-primary mt-8"
        >
          {t("Review profile settings", "Upravit nastavení profilu")}
        </Link>
      </div>
    );
  }

  return <HeroSectionContent featuredItem={featuredItem} />;
}
