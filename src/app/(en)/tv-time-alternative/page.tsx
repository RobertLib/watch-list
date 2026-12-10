import type { Metadata } from "next";
import Link from "@/i18n/Link";
import {
  Bookmark,
  CalendarDays,
  FileUp,
  ListChecks,
  MonitorPlay,
  Tv,
  Users,
  X,
} from "lucide-react";
import { StarIcon } from "@/components/icons";
import { pageMetadata } from "@/lib/page-metadata";
import { StructuredData } from "@/components/StructuredData";
import { SITE_URL, absoluteUrl } from "@/lib/routes";

export const metadata: Metadata = pageMetadata({
  title: "A TV Time Alternative With No Account",
  description:
    "TV Time closed in July 2026. WatchList tracks episodes, a watchlist and upcoming air dates in your browser, free, and can read a TV Time export you saved.",
  path: "/tv-time-alternative",
});

/**
 * For the people TV Time left behind when it closed.
 *
 * Written to be believed by someone comparing half a dozen replacements: it
 * says what this app does not do as plainly as what it does. A page that
 * claimed to replace everything would be found out at the first missing
 * feature, and the two things this app genuinely does differently – no
 * account, nothing that can be shut down with your history in it – are only
 * credible next to an honest list of what it lacks.
 */
export default function TVTimeAlternativePage() {
  return (
    <div className="page-container max-w-3xl pb-8 pt-10 sm:pt-14 [&_code]:rounded-md [&_code]:bg-white/[0.07] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[0.875em] [&_code]:text-fg">
      <StructuredData
        type="BreadcrumbList"
        data={{
          breadcrumbItems: [
            { name: "Home", url: SITE_URL },
            {
              name: "TV Time alternative",
              url: absoluteUrl("/tv-time-alternative"),
            },
          ],
        }}
      />

      <div>
        <p className="eyebrow mb-3">Since TV Time closed</p>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl">
          A TV Time alternative with no account
        </h1>
        <p className="mt-5 text-lg leading-relaxed text-fg-muted sm:text-xl">
          TV Time closed on 15 July 2026, and the watch histories people had
          kept in it for years went with it. WatchList tracks the same things –
          what you are watching, which episode you are up to, what airs next –
          without an account for anyone to close.
        </p>
      </div>

      <section className="panel relative isolate mt-12 overflow-hidden p-6 sm:mt-14 sm:p-8">
        <div
          className="pointer-events-none absolute -right-28 -top-28 -z-10 size-80 rounded-full bg-accent/10 blur-3xl"
          aria-hidden="true"
        />
        <h2 className="section-title mb-4">
          If you saved your TV Time data
        </h2>
        <p className="leading-relaxed text-fg-muted">
          Before it closed, TV Time let you download your data: a{" "}
          <code>gdpr-data.zip</code> from a data request, or in its last months
          a <code>tvtime-export-….zip</code> straight from the app. Either one
          can be read here. Your watched episodes are ticked against their
          series, the shows you had not started go on your watchlist, and your
          films come across as watched or to watch.
        </p>
        <Link
          href="/import"
          prefetch={false}
          className="btn btn-primary mt-6"
        >
          <FileUp className="size-[18px]" aria-hidden="true" />
          Import a TV Time export
        </Link>
        <p className="mt-6 border-t border-line pt-5 text-sm leading-relaxed text-fg-subtle">
          If you never saved one, the data cannot be requested any more. If you
          had moved it to Trakt in the meantime, a Trakt export imports here
          too; otherwise the shows you remember can be added back by search,
          and a whole season ticks in one click.
        </p>
      </section>

      <section className="mt-14 sm:mt-16">
        <h2 className="section-title mb-6">
          What you get that TV Time had
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          <li className="panel flex gap-4 p-5">
            <span
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"
              aria-hidden="true"
            >
              <ListChecks className="size-[18px]" />
            </span>
            <p className="text-[0.9375rem] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">Episode tracking.</span> Tick
              episodes one at a time or a season at once; every series has a
              progress bar, and the home page opens with the next unwatched
              episode of each show you are in the middle of.
            </p>
          </li>
          <li className="panel flex gap-4 p-5">
            <span
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"
              aria-hidden="true"
            >
              <CalendarDays className="size-[18px]" />
            </span>
            <p className="text-[0.9375rem] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">What airs next.</span> A{" "}
              <Link
                href="/calendar"
                prefetch={false}
                className="link rounded"
              >
                release calendar
              </Link>{" "}
              of upcoming episodes and film releases for everything you follow,
              which exports to your own calendar app.
            </p>
          </li>
          <li className="panel flex gap-4 p-5">
            <span
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"
              aria-hidden="true"
            >
              <Bookmark className="size-[18px]" />
            </span>
            <p className="text-[0.9375rem] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">A watchlist for films and series
              together</span>, sortable, and groupable by which of your streaming
              services each title is on right now.
            </p>
          </li>
          <li className="panel flex gap-4 p-5">
            <span
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"
              aria-hidden="true"
            >
              <StarIcon className="size-[18px]" />
            </span>
            <p className="text-[0.9375rem] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">Ratings and stats.</span> Score
              anything out of ten; see hours watched, top genres and a year in
              review.
            </p>
          </li>
          <li className="panel flex gap-4 p-5">
            <span
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"
              aria-hidden="true"
            >
              <MonitorPlay className="size-[18px]" />
            </span>
            <p className="text-[0.9375rem] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">Where to watch</span>, for more
              than two hundred countries.
            </p>
          </li>
          <li className="panel flex gap-4 p-5">
            <span
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"
              aria-hidden="true"
            >
              <Users className="size-[18px]" />
            </span>
            <p className="text-[0.9375rem] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">Profiles</span>, so two people
              sharing a browser keep separate lists.
            </p>
          </li>
        </ul>
      </section>

      <section className="mt-14 sm:mt-16">
        <h2 className="section-title mb-6">
          What it does not do
        </h2>
        <ul className="panel divide-y divide-line overflow-hidden">
          <li className="flex gap-4 px-5 py-4 sm:px-6 sm:py-5">
            <span
              className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-white/[0.06] text-fg-subtle ring-1 ring-inset ring-line"
              aria-hidden="true"
            >
              <X className="size-3.5" strokeWidth={2.5} />
            </span>
            <p className="text-[0.9375rem] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">No community.</span> There are no
              comments under episodes, no reactions, no friends list. If that was
              the part of TV Time you opened it for, this is not a replacement
              for it.
            </p>
          </li>
          <li className="flex gap-4 px-5 py-4 sm:px-6 sm:py-5">
            <span
              className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-white/[0.06] text-fg-subtle ring-1 ring-inset ring-line"
              aria-hidden="true"
            >
              <X className="size-3.5" strokeWidth={2.5} />
            </span>
            <p className="text-[0.9375rem] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">No syncing between devices.</span>{" "}
              Your lists live in the browser you made them in. To move them, or
              to keep them safe, you download a backup file and restore it
              elsewhere. Services built around an account, such as Trakt or
              Simkl, sync on their own; this one deliberately has no account.
            </p>
          </li>
          <li className="flex gap-4 px-5 py-4 sm:px-6 sm:py-5">
            <span
              className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-white/[0.06] text-fg-subtle ring-1 ring-inset ring-line"
              aria-hidden="true"
            >
              <X className="size-3.5" strokeWidth={2.5} />
            </span>
            <p className="text-[0.9375rem] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">No automatic tracking.</span>{" "}
              Nothing watches what you play on Netflix. You tick what you
              watched.
            </p>
          </li>
          <li className="flex gap-4 px-5 py-4 sm:px-6 sm:py-5">
            <span
              className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-white/[0.06] text-fg-subtle ring-1 ring-inset ring-line"
              aria-hidden="true"
            >
              <X className="size-3.5" strokeWidth={2.5} />
            </span>
            <p className="text-[0.9375rem] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">No app-store app.</span> It is a
              website that installs to a phone&apos;s home screen and works
              offline, not a native app.
            </p>
          </li>
        </ul>
      </section>

      <section className="mt-14 sm:mt-16">
        <h2 className="section-title mb-5">
          Why no account is the point
        </h2>
        <p className="border-l-2 border-accent/60 pl-5 leading-relaxed text-fg-muted sm:text-lg">
          TV Time&apos;s history was in TV Time&apos;s database, so when the
          company stopped, the history did. Here there is no database of
          yours to switch off: everything you track is stored by your own
          browser, the site is static files, and the{" "}
          <a
            href="https://github.com/RobertLib/watch-list"
            target="_blank"
            rel="noopener noreferrer"
            className="link rounded"
          >
            code is open
          </a>
          . The price is the one above – nothing syncs unless you carry a
          backup across – and the backup is a plain file you can open, so the
          next move, if there is one, starts from something you already hold.
        </p>
      </section>

      <section className="panel mt-14 flex flex-col gap-5 p-6 sm:mt-16 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <h2 className="text-xl font-semibold text-fg">Start without an export</h2>
          <p className="mt-1.5 leading-relaxed text-fg-muted">
            Find a series, tick where you are up to, and it is tracked.
          </p>
        </div>
        <Link
          href="/tv-shows"
          prefetch={false}
          className="btn btn-secondary shrink-0"
        >
          <Tv className="size-[18px]" aria-hidden="true" />
          Browse TV shows
        </Link>
      </section>
    </div>
  );
}
