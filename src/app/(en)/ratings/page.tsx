import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { StarIcon } from "@/components/icons";
import { RatedTitles } from "@/components/RatedTitles";

export const metadata: Metadata = pageMetadata({
  title: "What I Rated",
  description:
    "Every title you have scored out of ten, with the histogram of how you actually rate things.",
  noindex: true,
});

export default function RatingsPage() {
  return (
    <div className="page-container pb-16 pt-10 sm:pb-20 sm:pt-14">
      <div className="mx-auto max-w-4xl">
        <header className="mb-10 animate-fade-up sm:mb-12">
          <p className="eyebrow mb-3 flex items-center gap-2">
            <StarIcon className="size-4 fill-accent" aria-hidden="true" />
            Your scores
          </p>
          <h1 className="heading-display text-5xl text-fg sm:text-6xl">
            Everything you rated
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg-muted">
            Your scores, in one place – whether or not the title is still on
            your watchlist or marked watched.
          </p>
        </header>

        <RatedTitles />
      </div>
    </div>
  );
}
