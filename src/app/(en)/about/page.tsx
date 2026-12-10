import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import Link from "@/i18n/Link";
import { Clapperboard, Tv } from "lucide-react";
import { StructuredData } from "@/components/StructuredData";
import { SITE_URL, absoluteUrl } from "@/lib/routes";

export const metadata: Metadata = pageMetadata({
  title: "About",
  description:
    "What WatchList is, who made it, and why tracking what you mean to watch needs neither an account nor a subscription.",
  path: "/about",
});

export default function AboutPage() {
  return (
    // A <div>, not a <main>: the root layout already provides the one <main> the
    // document is allowed, and a nested one leaves assistive tech with two
    // candidates for "the main content".
    <div className="page-container max-w-3xl pb-8 pt-10 sm:pt-14">
      <StructuredData
        type="BreadcrumbList"
        data={{
          breadcrumbItems: [
            { name: "Home", url: SITE_URL },
            { name: "About", url: absoluteUrl("/about") },
          ],
        }}
      />

      <div>
        <p className="eyebrow mb-3">Free · No account · Open source</p>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl">
          About WatchList
        </h1>
        <p className="mt-5 text-lg leading-relaxed text-fg-muted sm:text-xl">
          WatchList is a free tool that helps you find movies and TV shows
          available on the streaming services you already subscribe to.
        </p>
      </div>

      <section className="mt-14 sm:mt-16">
        <h2 className="section-title mb-4">What it does</h2>
        <p className="leading-relaxed text-fg-muted">
          Instead of jumping between Netflix, Disney+, HBO Max, and other
          platforms to see what&apos;s available, WatchList lets you pick your
          services and instantly browse what you can watch right now. You can
          filter by genre, language, and rating to narrow down the options and
          find something that fits your mood, without paying for anything extra.
        </p>
      </section>

      <section className="mt-14 sm:mt-16">
        <h2 className="section-title mb-4">How it works</h2>
        <p className="leading-relaxed text-fg-muted">
          Movie and TV show data comes from{" "}
          <a
            href="https://www.themoviedb.org/"
            target="_blank"
            rel="noopener noreferrer"
            className="link rounded"
          >
            The Movie Database (TMDb)
          </a>
          . Streaming availability is provided by{" "}
          <a
            href="https://www.justwatch.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="link rounded"
          >
            JustWatch
          </a>
          {" "}through TMDb&apos;s API. WatchList uses this data to show you
          up-to-date information about
          what&apos;s trending, what&apos;s newly available, and what&apos;s
          rated highest, filtered to your region and your streaming providers.
        </p>
      </section>

      <section className="mt-14 sm:mt-16">
        <h2 className="section-title mb-4">Privacy</h2>
        <p className="leading-relaxed text-fg-muted">
          WatchList does not require an account. Your watchlist, watched titles,
          episode progress, ratings, region and streaming platforms are saved in
          this browser&apos;s storage. There is no WatchList account or server
          copy of your personal record.
        </p>
        <p className="mt-4 leading-relaxed text-fg-muted">
          Your browser contacts external services to load the information shown
          on the site:
        </p>
        <ul className="panel mt-5 divide-y divide-line overflow-hidden text-[0.9375rem] leading-relaxed text-fg-muted">
          <li className="px-5 py-4 sm:px-6">
            <span className="font-semibold text-fg">TMDb</span> — catalogues, posters,
            recommendations, title details and streaming availability. Requests
            include title or person IDs, search queries, and the region and
            provider IDs needed for filtering. Availability, recommendations,
            calendars and statistics also use IDs from your saved lists or
            viewing history to look up those titles.
          </li>
          <li className="px-5 py-4 sm:px-6">
            <span className="font-semibold text-fg">Wikipedia</span> — the editorial
            background shown on some title pages, requested by name when you open
            one.
          </li>
          <li className="px-5 py-4 sm:px-6">
            <span className="font-semibold text-fg">YouTube</span> — trailer thumbnails,
            and the player itself once you press play. Trailers are embedded
            through youtube-nocookie.com.
          </li>
          <li className="px-5 py-4 sm:px-6">
            <span className="font-semibold text-fg">Google Analytics</span> — optional
            traffic measurement, enabled only when the site owner configures it.
            When enabled, it receives page visits and page addresses and may use
            cookies. WatchList works without it.
          </li>
        </ul>
        <p className="mt-4 leading-relaxed text-fg-muted">
          External services receive your IP address and the inputs needed for
          each request. Your ratings and episode progress are processed locally.
          If you choose to share a list, its link contains the title IDs and any
          list name you include; anyone with that link can read it.
        </p>
      </section>

      <section className="mt-14 sm:mt-16">
        <h2 className="section-title mb-4">Open source</h2>
        <p className="leading-relaxed text-fg-muted">
          WatchList is open source. You can browse the code, report issues, or
          contribute on{" "}
          <a
            href="https://github.com/RobertLib/watch-list"
            target="_blank"
            rel="noopener noreferrer"
            className="link rounded"
          >
            GitHub
          </a>
          .
        </p>
      </section>

      <div className="mt-14 flex flex-col gap-3 border-t border-line pt-10 sm:mt-16 sm:flex-row">
        <Link
          href="/movies"
          prefetch={false}
          className="btn btn-primary btn-lg"
        >
          <Clapperboard className="size-[18px]" aria-hidden="true" />
          Browse Movies
        </Link>
        <Link
          href="/tv-shows"
          prefetch={false}
          className="btn btn-secondary btn-lg"
        >
          <Tv className="size-[18px]" aria-hidden="true" />
          Browse TV Shows
        </Link>
      </div>
    </div>
  );
}
