import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import Link from "@/i18n/Link";
import { ArrowLeft, Swords } from "lucide-react";
import { WatchlistRanking } from "@/components/WatchlistRanking";

export const metadata: Metadata = pageMetadata({
  title: "Rank Your Watchlist",
  description:
    "Nobody can order eighty films; everybody can pick between two. Enough of those and your watchlist sorts itself.",
  noindex: true,
});

export default function WatchlistRankingPage() {
  return (
    <div className="page-container pb-16 pt-8 sm:pb-20 sm:pt-12">
      {/* On a wide screen the explanation stands to the left of the duel and
          stays there while the list below it scrolls; on anything narrower it
          comes first. */}
      <div className="lg:grid lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] lg:items-start lg:gap-14 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] xl:gap-20">
        <div className="lg:sticky lg:top-24">
          <Link
            href="/watchlist"
            prefetch={false}
            className="btn btn-ghost btn-sm -ml-3 mb-6 text-fg-subtle"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Watchlist
          </Link>
          <header className="mb-8 animate-fade-up">
            <p className="eyebrow mb-3 flex items-center gap-2">
              <Swords className="size-4" aria-hidden="true" />
              Head to head
            </p>
            <h1 className="heading-display text-5xl text-fg sm:text-6xl lg:text-[3.5rem]">
              Rank your watchlist
            </h1>
            <p className="mt-4 text-lg leading-relaxed text-fg-muted lg:text-base">
              Nobody can order eighty films. Everybody can pick between two.
              Enough of those and the order falls out on its own.
            </p>
          </header>

          {/* What it is actually for, before the first pair rather than after.
              Without this the page is two posters and a bar that fills up, which
              answers no question anybody had. */}
          <ol className="mb-12 space-y-4 border-t border-line pt-6 text-sm leading-relaxed text-fg-muted sm:grid sm:grid-cols-3 sm:gap-6 sm:space-y-0 lg:mb-0 lg:block lg:space-y-5">
            <li className="flex gap-4">
              <span className="w-6 shrink-0 font-display text-3xl leading-none text-accent tabular">
                1
              </span>
              <span>
                You pick between two titles off your own watchlist. Fast, no
                thinking – just the one you would rather put on.
              </span>
            </li>
            <li className="flex gap-4">
              <span className="w-6 shrink-0 font-display text-3xl leading-none text-accent tabular">
                2
              </span>
              <span>
                Each answer nudges both titles up or down. Beating something you
                already rate highly counts for more than beating something you
                don&apos;t.
              </span>
            </li>
            <li className="flex gap-4">
              <span className="w-6 shrink-0 font-display text-3xl leading-none text-accent tabular">
                3
              </span>
              <span>
                After a couple of dozen rounds your watchlist has a real order – a
                personal top ten you can share as a link, and a first pick for the
                next time you cannot decide.
              </span>
            </li>
          </ol>
        </div>

        <WatchlistRanking />
      </div>
    </div>
  );
}
