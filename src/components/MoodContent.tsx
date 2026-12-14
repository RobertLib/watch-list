"use client";

import { Suspense, useEffect, type ReactNode } from "react";
import Link from "@/i18n/Link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { MediaSection } from "@/components/MediaSection";
import { LoadingSection } from "@/components/LoadingSpinner";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { SnapshotRefreshNotice } from "@/components/SnapshotRefreshNotice";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useSettingsKey } from "@/hooks/useSettings";
import { MOODS, localizeMood, type Mood } from "@/lib/moods";
import { MAX_MOOD_PAGE, loadMoodPicks, type MoodPicksPage } from "@/lib/mood-data";
import {
  landingPlatforms,
  onPlatform,
  type StreamingPlatform,
} from "@/lib/streaming-landing";
import { moodHref, streamingHref } from "@/lib/routes";
import { useLocale, useT } from "@/i18n/LocaleProvider";

function parsePage(raw: string | null) {
  return Math.max(1, Math.min(parseInt(raw ?? "1", 10) || 1, MAX_MOOD_PAGE));
}

interface MoodContentProps {
  /**
   * Resolved by the page from `moods.ts` (the path names it), and already in
   * the page's language – see `localizeMood`.
   */
  mood: Mood;
  /** Set on a platform landing – `/mood/christmas/netflix`. */
  platform?: StreamingPlatform;
  /** Page one, loaded at build time – or `null` for a build without TMDB. */
  snapshot: MoodPicksPage | null;
}

/**
 * One mood's picks – `/mood/easy-watch` – or what one streaming platform has of
 * them, at `/mood/easy-watch/netflix`. The list of moods lives at `/moods`.
 *
 * Built like `GenreListing`: the page number comes from the query string, which
 * the prerender cannot read, so the Suspense fallback is the prerendered page –
 * page one, from the build's snapshot – and the live half starts from the same
 * snapshot in the browser.
 */
export function MoodContent({ mood, platform, snapshot }: MoodContentProps) {
  return (
    <Suspense
      fallback={
        snapshot ? (
          <MoodPicksView mood={mood} platform={platform} page={1} picks={snapshot} />
        ) : (
          <MoodSkeleton mood={mood} platform={platform} />
        )
      }
    >
      <MoodPicks mood={mood} platform={platform} snapshot={snapshot} />
    </Suspense>
  );
}

function MoodSkeleton({
  mood,
  platform,
}: {
  mood: Mood;
  platform?: StreamingPlatform;
}) {
  return (
    <div className="page-container pb-8 pt-10 sm:pt-14">
      <MoodHeading mood={mood} platform={platform} page={1} />
      <LoadingSection count={12} />
    </div>
  );
}

function MoodPicks({ mood, platform, snapshot }: MoodContentProps) {
  const t = useT();
  const searchParams = useSearchParams();
  const router = useRouter();
  const settingsKey = useSettingsKey();
  const page = parsePage(searchParams.get("page"));

  const { data, isLoading, error, reload, refreshError, isRetrying } = useAsyncData(
    () => loadMoodPicks(mood, page, platform),
    [mood.slug, platform?.slug, page, settingsKey],
    page === 1 ? snapshot : null,
  );

  // A shared link or a settings change can leave the URL beyond the catalogue's
  // last page. Only correct it once both listings have answered: a failed half
  // may still have later pages. Keep the skeleton until the valid page loads.
  const correctionHref =
    data && !data.moviesFailed && !data.showsFailed && page > data.totalPages
      ? moodHref(mood.slug, data.totalPages, platform?.slug)
      : null;
  useEffect(() => {
    if (correctionHref) router.replace(correctionHref, { scroll: false });
  }, [correctionHref, router]);

  if (error) {
    return (
      <LoadFailureNotice
        title={t("Could not load this mood", "Tuto náladu se nepodařilo načíst")}
        onRetry={reload}
      />
    );
  }

  if (isLoading || !data || correctionHref) {
    return <MoodSkeleton mood={mood} platform={platform} />;
  }

  return (
    <MoodPicksView
      mood={mood}
      platform={platform}
      page={page}
      picks={data}
      onRetry={reload}
      notice={
        refreshError != null ? (
          // The build's picks stay up; the visitor's own (their region, their
          // services) are what did not arrive.
          <SnapshotRefreshNotice
            className="mb-10"
            message={t(
              "Showing saved picks – the ones for your region and services could not be loaded.",
              "Zobrazujeme uložený výběr – tipy pro váš region a vaše služby se nepodařilo načíst.",
            )}
            onRetry={reload}
            isRetrying={isRetrying}
          />
        ) : null
      }
    />
  );
}

/**
 * The top of the page: the mood in the app's own words, then what the page is.
 *
 * The label was the heading – "Something easy" – which is a fine name for a
 * card and tells neither a visitor arriving from a search nor the search engine
 * that sent them what is listed here. So the `<h1>` is the mood's `title`
 * ("Feel-Good Movies & TV Shows", and "… on Netflix" for a landing), and the
 * label stays as the line above it, where it reads as the voice it is.
 */
function MoodHeading({
  mood,
  platform,
  page,
}: {
  mood: Mood;
  platform?: StreamingPlatform;
  page: number;
}) {
  const t = useT();
  const locale = useLocale();
  return (
    <div className="mb-10 sm:mb-12">
      <Link
        href={platform ? moodHref(mood.slug) : "/moods"}
        prefetch={false}
        className="btn btn-ghost btn-sm -ml-3 mb-6 h-auto min-h-9 whitespace-normal py-2 text-left leading-snug sm:mb-8"
      >
        <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
        {platform
          ? t(`${mood.label}, on every service`, `${mood.label} – na všech službách`)
          : t("All moods", "Všechny nálady")}
      </Link>
      <p className="eyebrow mb-3 flex items-center gap-2">
        <span
          aria-hidden="true"
          className="text-base leading-none tracking-normal"
        >
          {mood.emoji}
        </span>
        {mood.label}
      </p>
      <h1 className="heading-display max-w-4xl text-[2.75rem] text-fg sm:text-6xl">
        {mood.title}
        {platform && ` ${onPlatform(platform, locale)}`}
      </h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg-muted">
        {mood.description}
        {page > 1 && t(` – page ${page}`, ` – strana ${page}`)}
      </p>
      {platform && (
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-fg-subtle">
          {locale === "cs" ? (
            <>
              Jen to, co je na službě {platform.name} ve vašem regionu právě
              k dispozici, od nejlépe hodnocených.
            </>
          ) : (
            <>
              Only what {platform.name} is streaming in your region right now,
              best-rated first.
            </>
          )}{" "}
          <Link
            href={streamingHref(platform.slug)}
            prefetch={false}
            className="font-medium text-accent hover:underline"
          >
            {t(
              `What else is on ${platform.name}`,
              `Co dalšího ${onPlatform(platform, "cs")}`,
            )}
          </Link>
        </p>
      )}
    </div>
  );
}

function MoodPicksView({
  mood,
  platform,
  page,
  picks,
  onRetry,
  notice = null,
}: {
  mood: Mood;
  platform?: StreamingPlatform;
  page: number;
  picks: MoodPicksPage;
  /** Absent in the prerender, where a failed half never gets this far. */
  onRetry?: () => void;
  /** Shown under the heading: the snapshot's refresh failing, for one. */
  notice?: ReactNode;
}) {
  const t = useT();
  const locale = useLocale();
  const { movies, shows, moviesFailed, showsFailed, totalPages } = picks;
  const nothingHere = platform
    ? t(
        `Nothing in this mood is streaming on ${platform.name} in your region right now.`,
        `Na službě ${platform.name} teď ve vašem regionu z této nálady nic neběží.`,
      )
    : t(
        "Nothing came back for this one. Try another mood.",
        "Pro tuto náladu jsme nic nenašli. Zkuste jinou.",
      );

  // The others in the same section of `/moods`, not all sixty: a list of
  // everything is a sitemap, and the neighbours are what someone who came for
  // heists might also be in the mood for.
  const neighbours = MOODS.filter(
    (other) => other.group === mood.group && other.slug !== mood.slug,
  ).map((other) => localizeMood(other, locale));

  return (
    <div className="page-container pb-8 pt-10 sm:pt-14">
      <MoodHeading mood={mood} platform={platform} page={page} />
      {notice}

      {/* A half the mood does not have is not a half that came back empty. */}
      {mood.movie &&
        (moviesFailed ? (
          <LoadFailureNotice
            title={t("Could not load films", "Filmy se nepodařilo načíst")}
            onRetry={onRetry}
            compact
          />
        ) : (
          <MediaSection
            title={shows.length > 0 ? t("Films", "Filmy") : ""}
            items={movies}
            size="medium"
            showViewToggle
            emptyMessage={
              shows.length > 0
                ? t("No films on this page.", "Na této stránce nejsou žádné filmy.")
                : nothingHere
            }
          />
        ))}

      {showsFailed ? (
        <LoadFailureNotice
          title={t("Could not load series", "Seriály se nepodařilo načíst")}
          onRetry={onRetry}
          compact
        />
      ) : mood.movie ? (
        shows.length > 0 && (
          <div className="mt-14 sm:mt-16">
            <MediaSection
              title={t("Series", "Seriály")}
              items={shows}
              size="medium"
              emptyMessage=""
            />
          </div>
        )
      ) : (
        mood.tv && (
          <MediaSection
            title=""
            items={shows}
            size="medium"
            showViewToggle
            emptyMessage={nothingHere}
          />
        )
      )}

      {totalPages > 1 && (
        <nav
          aria-label={t("Pagination", "Stránkování")}
          className="mt-12 flex flex-wrap items-center justify-center gap-3 sm:mt-14"
        >
          {page > 1 && (
            <Link
              href={moodHref(mood.slug, page - 1, platform?.slug)}
              prefetch={false}
              className="btn btn-secondary"
            >
              {t("← Previous", "← Předchozí")}
            </Link>
          )}
          <span className="tabular px-2 text-sm text-fg-subtle">
            {t(`Page ${page} of ${totalPages}`, `Strana ${page} z ${totalPages}`)}
          </span>
          {page < totalPages && (
            <Link
              href={moodHref(mood.slug, page + 1, platform?.slug)}
              prefetch={false}
              className="btn btn-secondary"
            >
              {t("Next →", "Další →")}
            </Link>
          )}
        </nav>
      )}

      {/* Sideways links between the mood and its per-platform views. */}
      {mood.platforms && (
        <section className="mt-16 border-t border-line pt-12 sm:mt-20 sm:pt-14">
          <h2 className="section-title mb-5 sm:mb-6">
            {platform
              ? t(`${mood.title} on other platforms`, `${mood.title} na jiných službách`)
              : t(
                  `${mood.title} on your streaming service`,
                  `${mood.title} na vaší streamovací službě`,
                )}
          </h2>
          <ul className="flex flex-wrap gap-2">
            {landingPlatforms(locale).filter(
              (other) => other.slug !== platform?.slug,
            ).map((other) => (
              <li key={other.slug}>
                <Link
                  href={moodHref(mood.slug, 1, other.slug)}
                  prefetch={false}
                  className="chip h-10 px-4"
                >
                  {other.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section
        className={
          mood.platforms
            ? "mt-12 sm:mt-14"
            : "mt-16 border-t border-line pt-12 sm:mt-20 sm:pt-14"
        }
      >
        <h2 className="section-title mb-5 sm:mb-6">
          {t("Another kind of evening", "Jiný typ večera")}
        </h2>
        <ul className="flex flex-wrap gap-2">
          {neighbours.map((other) => (
            <li key={other.slug}>
              <Link
                href={moodHref(other.slug)}
                prefetch={false}
                className="chip h-10 gap-2 pl-3.5 pr-4"
              >
                <span aria-hidden="true" className="text-base leading-none">
                  {other.emoji}
                </span>
                {other.label}
              </Link>
            </li>
          ))}
          <li>
            <Link
              href="/moods"
              prefetch={false}
              className="chip h-10 px-4 font-semibold text-accent hover:text-accent-strong"
            >
              {t("All moods →", "Všechny nálady →")}
            </Link>
          </li>
        </ul>
      </section>
    </div>
  );
}
