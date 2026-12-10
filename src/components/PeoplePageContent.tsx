"use client";

import Image from "next/image";
import Link from "@/i18n/Link";
import { tmdbApi } from "@/lib/tmdb";
import { createSlug } from "@/lib/utils";
import { personHref } from "@/lib/routes";
import { PeopleContent } from "@/components/PeopleContent";
import { departmentName, PersonPlaceholder } from "@/components/PersonGrid";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { SnapshotRefreshNotice } from "@/components/SnapshotRefreshNotice";
import { PeopleSkeleton } from "@/components/skeletons";
import { useAsyncData } from "@/hooks/useAsyncData";
import { loadPopularPeople } from "@/lib/listing-sections";
import type { Person } from "@/types/tmdb";
import { useLocale, useT } from "@/i18n/LocaleProvider";

/**
 * `/people`: whoever TMDB says is popular this week (`loadPopularPeople`).
 *
 * Starts from the build's snapshot of the list (`build-time-tmdb.ts`) where
 * there is one, so the prerendered page names and links to everyone on it, and
 * replaces it with this week's list once the browser has it.
 */
export function PeoplePageContent({
  snapshot = null,
}: {
  snapshot?: Person[] | null;
}) {
  const {
    data: people,
    isLoading,
    reload,
    refreshError,
    isRetrying,
  } = useAsyncData(loadPopularPeople, [], snapshot);
  const locale = useLocale();
  const t = useT();

  if (isLoading) return <PeopleSkeleton />;

  if (!people || people.length === 0) {
    return (
      <LoadFailureNotice
        title={t("Could not load people", "Osobnosti se nepodařilo načíst")}
        description={t(
          "TMDB did not answer. Check your connection and try again.",
          "TMDB neodpovídá. Zkontrolujte připojení a zkuste to znovu.",
        )}
        onRetry={reload}
      />
    );
  }

  const featured = people[0];
  // One file for the sharp portrait and the blurred wash behind it, so the hero
  // costs a single download. h632 is the narrowest profile size that covers the
  // 160px portrait on a 2x screen (w185 only covers it at 1x), and it is the
  // size the grid below asks for – where this same person is the first card.
  const featuredProfileUrl = featured
    ? tmdbApi.getImageUrl(featured.profile_path, "h632")
    : "";

  return (
    <div className="pb-8">
      {/* Banner: the most popular face, blurred into a wash behind the page's
          title. Pulled up under the see-through header like the other
          banners. */}
      <div className="relative -mt-16 overflow-hidden">
        {featured && (
          <div className="grain absolute inset-0">
            {/* Blurred background from first person's poster */}
            {featured.profile_path && (
              <div className="absolute inset-0 scale-125">
                <Image
                  src={featuredProfileUrl}
                  alt={t(`${featured.name} background`, `${featured.name} – pozadí`)}
                  fill
                  className="object-cover object-[center_20%] opacity-35 blur-3xl saturate-150"
                  aria-hidden="true"
                  loading="eager"
                />
              </div>
            )}
            <div className="absolute inset-0 bg-linear-to-r from-canvas via-canvas/75 to-canvas/30" />
            <div className="absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-canvas via-canvas/70 to-canvas/0" />
            <div className="absolute inset-x-0 top-0 h-32 bg-linear-to-b from-canvas/70 to-canvas/0" />
          </div>
        )}

        <div className="page-container relative pb-12 pt-28 sm:pb-16 sm:pt-32">
          <div className="flex flex-col gap-10 lg:flex-row lg:items-end lg:justify-between lg:gap-16">
            <div className="max-w-2xl animate-fade-up">
              <p className="eyebrow mb-4">{t("Cast & crew", "Herci a tvůrci")}</p>
              <h1 className="heading-display text-5xl text-fg sm:text-6xl lg:text-7xl">
                {t("Popular People", "Populární osobnosti")}
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-fg-muted sm:mt-5 sm:text-lg">
                {t(
                  "The most popular personalities in film and TV this week",
                  "Nejpopulárnější osobnosti filmu a televize tohoto týdne",
                )}
              </p>
            </div>

            {/* Spotlight */}
            {featured && (
              <div className="glass flex w-full max-w-lg animate-fade-up items-center gap-5 rounded-2xl p-3 pr-5 shadow-[var(--shadow-card)] [animation-delay:120ms] sm:gap-6 sm:p-4 sm:pr-6 lg:w-auto lg:shrink-0">
                <Link
                  href={personHref(createSlug(featured.name, featured.id))}
                  prefetch={false}
                  className="group shrink-0 rounded-xl"
                >
                  <div className="relative aspect-[2/3] w-28 overflow-hidden rounded-xl bg-surface-2 shadow-[var(--shadow-card)] ring-1 ring-inset ring-white/10 transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:-translate-y-0.5 sm:w-32 lg:w-40">
                    {featured.profile_path ? (
                      <Image
                        src={featuredProfileUrl}
                        alt={featured.name}
                        fill
                        className="object-cover transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:scale-[1.05]"
                        loading="eager"
                        fetchPriority="high"
                      />
                    ) : (
                      <PersonPlaceholder name={featured.name} />
                    )}
                  </div>
                </Link>
                <div className="min-w-0">
                  <p className="eyebrow mb-2">
                    {t("Most Popular Right Now", "Teď nejpopulárnější")}
                  </p>
                  {/* Not a heading. The spotlight used to come before the
                      page's "Popular People" h1, and an h2 here opened the
                      outline one level below a title it had not reached yet.
                      It now follows the h1, but is still no section of its
                      own: the person is also the first card of the grid under
                      that h1. */}
                  <Link
                    href={personHref(createSlug(featured.name, featured.id))}
                    prefetch={false}
                    className="rounded-md text-fg transition-colors hover:text-accent"
                  >
                    <p className="font-display text-3xl leading-[1.05] tracking-[-0.01em] sm:text-4xl">
                      {featured.name}
                    </p>
                  </Link>
                  <p className="mt-1.5 text-sm text-fg-muted">
                    {departmentName(featured.known_for_department, locale)}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {featured.known_for.slice(0, 3).map((item) => {
                      const title =
                        "title" in item
                          ? (item as { title: string }).title
                          : "name" in item
                            ? (item as { name: string }).name
                            : "";
                      if (!title) return null;
                      return (
                        <span
                          key={(item as { id: number }).id}
                          className="inline-block h-7 max-w-full truncate rounded-full bg-white/[0.08] px-3 text-xs font-medium leading-7 text-fg-muted ring-1 ring-inset ring-white/10"
                        >
                          {title}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="page-container">
        {refreshError != null && (
          <SnapshotRefreshNotice
            className="mb-8"
            message={t(
              "Showing a saved list – this week's could not be loaded.",
              "Zobrazujeme uložený žebříček – ten z tohoto týdne se nepodařilo načíst.",
            )}
            onRetry={reload}
            isRetrying={isRetrying}
          />
        )}

        <PeopleContent people={people} />
      </div>
    </div>
  );
}
