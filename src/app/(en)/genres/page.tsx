import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { PageHero } from "@/components/PageHero";
import { GenresContent } from "@/components/GenresContent";
import { StructuredData } from "@/components/StructuredData";
import { SITE_URL, absoluteUrl } from "@/lib/routes";

export const metadata: Metadata = pageMetadata({
  title: "Genres",
  description:
    "Every film and TV genre in one place, from Action to Documentary. Pick one and see what is worth watching on the services you have.",
  path: "/genres",
});

export default function GenresPage() {
  return (
    <div>
      {/* Every genre link below is prerendered from `genre-catalog.ts`: this
          page is how a crawler reaches the genre pages and their platform
          landings. */}
      <StructuredData
        type="BreadcrumbList"
        data={{
          breadcrumbItems: [
            { name: "Home", url: SITE_URL },
            { name: "Genres", url: absoluteUrl("/genres") },
          ],
        }}
      />

      <PageHero
        title="Genres"
        description="Browse movies and TV shows by genre"
        mediaType="all"
      />

      <div className="page-container pb-8 pt-4 sm:pt-6">
        <GenresContent />

        {/* SEO editorial section */}
        <section
          aria-labelledby="genres-guide-heading"
          className="mt-20 border-t border-line pt-16 sm:mt-24 sm:pt-20"
        >
          <div className="max-w-3xl">
            <h2
              id="genres-guide-heading"
              className="heading-display text-4xl text-fg sm:text-5xl"
            >
              Explore Movies &amp; TV Shows by Genre
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-fg-muted">
              Genre browsing is one of the fastest ways to find your next watch.
              Whether you&apos;re craving the adrenaline of an Action thriller,
              the laughs of a stand-up Comedy special, the tension of a Crime
              drama, or the wonder of a Sci-Fi epic, WatchList lets you dive
              straight into the category that fits your mood, without wading
              through unrelated titles.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Action &amp; Adventure
              </h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                High-speed chases, epic battles, and globe-trotting heroes.
                Explore the best Action and Adventure movies and series, from
                blockbuster franchises to indie thrillers you may have missed.
              </p>
            </div>
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">Drama &amp; Crime</h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                Complex characters, moral dilemmas, and gripping storylines.
                Browse top-rated Drama films and binge-worthy Crime series that
                keep you glued to the screen from the first scene to the last.
              </p>
            </div>
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">Comedy &amp; Romance</h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                Sometimes you just need a good laugh or a heartwarming love
                story. Find the highest-rated Comedies and Romantic films for
                date nights, solo evenings, or movie nights with friends.
              </p>
            </div>
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">Sci-Fi &amp; Fantasy</h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                Alternate universes, futuristic technology, mythical worlds.
                Discover the most imaginative Sci-Fi movies and Fantasy TV
                series, from space operas to epic fantasy sagas.
              </p>
            </div>
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Horror &amp; Thriller
              </h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                Jump scares, psychological terror, and edge-of-your-seat
                suspense. Browse the scariest Horror movies and most gripping
                Thriller series available on your streaming services right now.
              </p>
            </div>
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Documentary &amp; Reality
              </h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                True stories that are stranger than fiction. Explore acclaimed
                Documentary films and compelling Reality TV shows covering
                everything from nature and history to true crime and culture.
              </p>
            </div>
          </div>

          <p className="mt-8 max-w-3xl text-sm leading-relaxed text-fg-subtle">
            Each genre page on WatchList can be filtered by streaming platform
            and region, so you only see titles you can actually watch right now.
            Add anything that catches your eye to your personal watchlist, no
            account needed.
          </p>
        </section>
      </div>
    </div>
  );
}
