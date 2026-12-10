import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { PageHero } from "@/components/PageHero";
import { MoviesContent } from "@/components/MoviesContent";
import { getMovieSectionsSnapshot } from "@/lib/build-time-tmdb";

export const metadata: Metadata = pageMetadata({
  title: "Movies",
  description:
    "Browse trending, now playing, upcoming and top-rated films. Filter by genre, rating, year and the streaming services you already pay for.",
  path: "/movies",
});

export default async function MoviesPage() {
  const snapshot = await getMovieSectionsSnapshot();

  return (
    <div>
      <PageHero
        title="Movies"
        description="Discover the latest and greatest movies"
        mediaType="movie"
      />

      <div className="page-container pb-8 pt-4 sm:pt-6">
        {/* The fixed sections are prerendered from the build's snapshot; the
            filterable grid above them renders in the browser. */}
        <MoviesContent snapshot={snapshot} />

        {/* Editorial section – part of the prerendered shell */}
        <section
          aria-labelledby="movies-guide-heading"
          className="mt-20 grid gap-10 border-t border-line pt-16 sm:mt-24 sm:pt-20 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16"
        >
          <div className="lg:sticky lg:top-24 lg:self-start">
            <h2
              id="movies-guide-heading"
              className="heading-display text-4xl text-fg sm:text-5xl"
            >
              Discover Your Next Favorite Movie
            </h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-fg-muted">
              From Oscar-winning dramas to summer blockbusters, WatchList helps
              you navigate the vast world of cinema. Our movie database is
              updated daily with the latest releases, box-office hits, and
              hidden gems across every genre, so there&apos;s always something
              new to discover, whether you&apos;re a casual viewer or a
              dedicated cinephile.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Browse Movies by Streaming Platform
              </h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                Filter movies available on Netflix, Amazon Prime Video, Disney+,
                HBO Max, Apple TV+, Hulu, Paramount+, and dozens of other
                streaming services. See exactly what&apos;s included in your
                current subscriptions, no extra cost, no guesswork, no app
                hopping.
              </p>
            </div>
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Filter by Genre, Rating &amp; Year
              </h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                Whether you want a high-octane Action thriller, a feel-good
                Romantic Comedy, a thought-provoking Documentary, or a
                spine-tingling Horror film, our genre filters narrow the list
                instantly. Combine with rating and release year to find exactly
                what fits tonight&apos;s mood.
              </p>
            </div>
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Now Playing, Upcoming &amp; Top Rated
              </h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                Keep up with movies currently in theaters, preview upcoming
                releases before they arrive, or explore the all-time top-rated
                films according to audience scores. WatchList pulls real-time
                data so the listings always reflect what&apos;s actually playing
                and what&apos;s genuinely highly regarded.
              </p>
            </div>
            <div className="panel p-6">
              <h3 className="mb-2 text-lg font-semibold text-fg">
                Save Movies to Your Personal Watchlist
              </h3>
              <p className="text-sm leading-relaxed text-fg-subtle">
                Spotted a recommendation in a review, a trailer, or from a
                friend? Add it to your watchlist in one click. No account
                required, your list is stored privately in your browser and is
                ready whenever you come back on the same device.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
