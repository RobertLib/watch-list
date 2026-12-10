import Link from "@/i18n/Link";
import { Compass, Search } from "lucide-react";
import { useT } from "@/i18n/LocaleProvider";

/**
 * Whether a failed load means "TMDB has no such thing" rather than "TMDB did
 * not answer".
 *
 * The transport throws one shape for every bad status – `TMDB API error: 404
 * Not Found (url)` – and the detail pages used to treat every rejection as a
 * miss. A 429 from a shared read token, a 500, a timeout: each was reported to
 * the visitor as "this film does not exist", with no way to try again. Only a
 * genuine 404 is a miss; everything else is a `LoadFailureNotice` with a retry.
 *
 * Lives beside the notice because this is the one question that decides
 * whether to render it.
 */
export function isNotFoundError(error: unknown): boolean {
  return error instanceof Error && /^TMDB API error: 404\b/.test(error.message);
}

/**
 * "We looked, and it is not there", rendered inside a page that did load.
 *
 * Distinct from `app/not-found.tsx`, which answers a URL matching no route at
 * all. Every detail page now discovers its miss in the browser, after the route
 * itself has been served – a film id that TMDB does not know is a state of this
 * page, not a different page.
 */
export function NotFoundNotice({
  title,
  description,
  backHref,
  backLabel,
}: {
  title: string;
  description: string;
  backHref: string;
  backLabel: string;
}) {
  // A hook, with no `"use client"` here: every importer is a Client Component.
  const t = useT();
  return (
    <div className="page-container relative isolate flex min-h-[60svh] flex-col items-center justify-center overflow-hidden py-16 text-center sm:py-24">
      <div
        className="pointer-events-none absolute left-1/2 top-[40%] -z-10 h-72 w-[min(36rem,120%)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/[0.08] blur-3xl"
        aria-hidden="true"
      />
      <div className="mb-8 grid size-20 animate-scale-in place-items-center rounded-full bg-accent-soft text-accent shadow-[var(--shadow-glow)] ring-1 ring-inset ring-accent/40">
        <Compass className="size-9" strokeWidth={1.5} aria-hidden="true" />
      </div>
      <h1 className="heading-display text-4xl text-fg sm:text-5xl">{title}</h1>
      <p className="mx-auto mt-4 max-w-md leading-relaxed text-fg-muted">
        {description}
      </p>

      <div className="mt-9 flex w-full flex-col justify-center gap-2.5 sm:w-auto sm:flex-row">
        <Link
          href={backHref}
          prefetch={false}
          className="btn btn-primary btn-lg"
        >
          {backLabel}
        </Link>
        <Link
          href="/search"
          prefetch={false}
          className="btn btn-secondary btn-lg"
        >
          <Search className="size-[18px]" aria-hidden="true" />
          {t("Search WatchList", "Hledat na WatchListu")}
        </Link>
      </div>
    </div>
  );
}
