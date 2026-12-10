import type { Metadata } from "next";
import Link from "@/i18n/Link";
import { pageMetadata } from "@/lib/page-metadata";
import { StructuredData } from "@/components/StructuredData";
import { ImportData } from "@/components/ImportData";
import { SITE_URL, absoluteUrl } from "@/lib/routes";

export const metadata: Metadata = pageMetadata({
  title: "Import from Letterboxd, IMDb, Trakt or TV Time",
  description:
    "Bring your watchlist, watched history, ratings and episode progress from Letterboxd, IMDb, Trakt or TV Time. Read in your browser – no account, no upload.",
  path: "/import",
});

/** What each service's export brings across, and how to get it. */
const SOURCES = [
  {
    name: "Letterboxd",
    file: "ZIP",
    how: (
      <>
        On Letterboxd, open <strong>Settings → Data → Export Your Data</strong>.
        It downloads a ZIP; choose that file here as it is.
      </>
    ),
    brings:
      "Your watchlist, your watched films, your diary dates and your ratings – stars out of five become a score out of ten.",
    note: "Letterboxd identifies a film by name and year, so each one is matched by searching TMDB. A film whose name and year do not agree with anything there is listed at the end rather than guessed at.",
  },
  {
    name: "IMDb",
    file: "CSV",
    how: (
      <>
        On IMDb, open <strong>Your Watchlist</strong>, <strong>Your Ratings</strong>{" "}
        or any list and choose <strong>Export</strong>. IMDb prepares a CSV file
        to download; choose it here. Several files at once is fine.
      </>
    ),
    brings:
      "Ratings arrive as scores and as watched titles. A watchlist or any other list arrives as titles to watch.",
    note: "IMDb's watchlist and its custom lists export in the same shape, so a list you kept for another reason will also land on your watchlist. Single rated episodes are left out: there is nowhere to put them here.",
  },
  {
    name: "Trakt",
    file: "ZIP",
    how: (
      <>
        In Trakt&apos;s web app, open <strong>Settings → Data → Export</strong>.
        It downloads a ZIP named <code>trakt-export-…</code>; choose that file.
      </>
    ),
    brings:
      "Your watchlist, your watched films, your ratings, and every episode in your history – ticked against its series, so each one picks up where you left off.",
    note: "Trakt carries TMDB's own ids, so nothing has to be guessed. Collections, custom lists, comments and likes are not read.",
  },
  {
    name: "TV Time",
    file: "ZIP",
    how: (
      <>
        TV Time closed on 15 July 2026 and a new export can no longer be
        requested. If you saved one before then – <code>gdpr-data.zip</code>{" "}
        from a data request, or the <code>tvtime-export-….zip</code> the app
        offered in its last months – choose it here.
      </>
    ),
    brings:
      "Every watched episode, ticked against its series; the shows you followed and had not started, as titles to watch; and your films, watched and to watch.",
    note: "Series are matched by the TheTVDB id TV Time kept for them. In the older export, films have no id at all – only a name, sometimes a translated one, and a release date – so some will not be found.",
  },
] as const;

/**
 * Import: the way in for someone who already has a list somewhere else.
 *
 * An indexable page with the tool on it, rather than a button in settings –
 * people look for "import Letterboxd watchlist" and "TV Time export" by name,
 * and the answer to both is this page.
 */
export default function ImportPage() {
  return (
    <div className="page-container max-w-3xl pb-8 pt-10 sm:pt-14 [&_code]:rounded-md [&_code]:bg-white/[0.07] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[0.875em] [&_code]:text-fg">
      <StructuredData
        type="BreadcrumbList"
        data={{
          breadcrumbItems: [
            { name: "Home", url: SITE_URL },
            { name: "Import", url: absoluteUrl("/import") },
          ],
        }}
      />

      <div className="mb-10 sm:mb-12">
        <p className="eyebrow mb-3">Import</p>
        <h1 className="heading-display text-5xl text-fg sm:text-6xl">
          Import your watchlist and history
        </h1>
        <p className="mt-5 text-lg leading-relaxed text-fg-muted">
          Bring what you have already tracked on Letterboxd, IMDb, Trakt or TV
          Time: what you mean to watch, what you have watched, the scores you
          gave and the episodes you are up to. There is no account to create –
          the export is read in your browser and your lists stay in it.
        </p>
      </div>

      <ImportData />

      <section className="mt-16 sm:mt-20">
        <h2 className="section-title mb-6">
          Where to get your export
        </h2>
        <div className="space-y-3">
          {SOURCES.map((source) => (
            <div key={source.name} className="panel p-5 sm:p-7">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-lg font-semibold text-fg">
                  {source.name}
                </h3>
                <span className="tag">{source.file}</span>
              </div>
              <p className="leading-relaxed text-fg-muted [&_strong]:font-semibold [&_strong]:text-fg">
                {source.how}
              </p>
              <p className="mt-3 leading-relaxed text-fg-muted">
                <span className="font-semibold text-fg">What comes across:</span>{" "}
                {source.brings}
              </p>
              <p className="mt-4 border-t border-line pt-4 text-sm leading-relaxed text-fg-subtle">
                {source.note}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-16 sm:mt-20">
        <h2 className="section-title mb-5">
          What an import does, and does not
        </h2>
        <ul className="list-disc space-y-3 pl-5 leading-relaxed text-fg-muted marker:text-accent">
          <li>
            It only adds. Nothing already on your lists is removed or changed,
            and a score you gave here is never replaced by an imported one.
          </li>
          <li>
            A title the export says you have watched leaves your watchlist, the
            same as when you mark one watched yourself.
          </li>
          <li>
            Nothing is saved until every title has been matched, so you can
            cancel part-way. And because it only adds, importing the same file
            twice does no harm.
          </li>
          <li>
            Reviews, comments, likes, followers and custom lists are not
            imported. Neither is anything about your account.
          </li>
          <li>
            Each list holds 2,000 titles. A longer history keeps its most
            recent 2,000.
          </li>
        </ul>
      </section>

      <section className="mt-16 sm:mt-20">
        <h2 className="section-title mb-5">
          Where your data goes
        </h2>
        <p className="leading-relaxed text-fg-muted">
          Nowhere. The file is opened by this page, in your browser, and is not
          uploaded. To find each title, its name or id is looked up at TMDB –
          the public film database every page here already uses. What is
          imported is kept in this browser&apos;s storage, where the rest of
          your lists are; there is no account behind it, so{" "}
          <Link
            href="/profile"
            prefetch={false}
            className="link rounded"
          >
            download a backup
          </Link>{" "}
          once you are set up.
        </p>
      </section>

      <section className="panel relative isolate mt-16 overflow-hidden p-6 sm:mt-20 sm:p-8">
        <div
          className="pointer-events-none absolute -right-24 -top-24 -z-10 size-72 rounded-full bg-accent/10 blur-3xl"
          aria-hidden="true"
        />
        <h2 className="text-xl font-semibold text-fg">Coming from TV Time?</h2>
        <p className="mt-2 max-w-xl leading-relaxed text-fg-muted">
          What this app does that TV Time did, what it does not, and what to do
          if you never saved an export.
        </p>
        <Link
          href="/tv-time-alternative"
          prefetch={false}
          className="btn btn-secondary mt-5 h-auto min-h-11 whitespace-normal py-3 text-left"
        >
          WatchList as a TV Time alternative →
        </Link>
      </section>
    </div>
  );
}
