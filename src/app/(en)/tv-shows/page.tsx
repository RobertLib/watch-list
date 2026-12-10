import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { PageHero } from "@/components/PageHero";
import { TVShowsContent } from "@/components/TVShowsContent";
import { getTVSectionsSnapshot } from "@/lib/build-time-tmdb";

export const metadata: Metadata = pageMetadata({
  title: "TV Shows",
  description:
    "Browse popular, airing and top-rated TV series. Filter by genre, rating and the streaming services you already subscribe to.",
  path: "/tv-shows",
});

export default async function TVShowsPage() {
  const snapshot = await getTVSectionsSnapshot();

  return (
    <div>
      <PageHero
        title="TV Shows"
        description="Discover the latest and greatest TV shows"
        mediaType="tv"
      />

      <div className="page-container pb-8 pt-4 sm:pt-6">
        {/* The fixed sections are prerendered from the build's snapshot; the
            filterable grid above them renders in the browser. */}
        <TVShowsContent snapshot={snapshot} />

        {/* Editorial section – part of the prerendered shell */}
        <section
          aria-labelledby="tv-guide-heading"
          className="mt-20 grid gap-10 border-t border-line pt-16 sm:mt-24 sm:pt-20 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16"
        >
          <div className="lg:sticky lg:top-24 lg:self-start">
            <h2
              id="tv-guide-heading"
              className="heading-display text-4xl text-fg sm:text-5xl"
            >
              Find Your Next Binge-Worthy TV Show
            </h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-fg-muted">
              From prestige drama series to addictive reality competition shows,
              WatchList makes it easy to find what to watch next on television.
              Our TV show database covers thousands of series across every genre
              and platform, updated daily with the latest premieres, season
              renewals, and trending picks so you never run out of things to
              watch.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Browse TV Shows by Streaming Service
              </h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                Filter TV shows available on Netflix, HBO Max, Disney+, Amazon
                Prime Video, Apple TV+, Peacock, Paramount+, and many more. Find
                full series included in your existing subscriptions so you can
                start watching immediately, no extra spending required.
              </p>
            </div>
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Filter by Genre &amp; Rating
              </h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                Narrow down thousands of shows by genre, Drama, Comedy, Crime,
                Sci-Fi, Fantasy, Documentary, Reality, and more. Combine genre
                filters with audience ratings to surface only highly-regarded
                series worth your time.
              </p>
            </div>
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Currently Airing &amp; Top Rated Series
              </h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                Discover shows currently airing new episodes, track returning
                series with upcoming season premieres, or dive into the all-time
                top-rated TV shows loved by audiences worldwide. Stay current
                with what&apos;s on tonight without scrolling through endless
                streaming menus.
              </p>
            </div>
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Full Series Details &amp; Episode Guides
              </h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                Each TV show page includes cast and crew credits, episode
                counts, season information, viewer reviews, trailers, and
                streaming availability, everything you need to decide whether to
                commit to a new series before you start watching. Add any show
                to your watchlist with a single click.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
