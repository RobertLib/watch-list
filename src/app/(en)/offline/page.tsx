import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import Link from "@/i18n/Link";
import { RefreshCw, WifiOff } from "lucide-react";

export const metadata: Metadata = pageMetadata({
  title: "Offline",
  description:
    "You are offline. Your watchlist is stored in this browser and is still here.",
  noindex: true,
});

/**
 * The last fallback when a navigation fails with no network.
 *
 * Reached less often than it used to be: the worker keeps a copy of every page
 * the visitor has actually opened and serves that first, so this is now what
 * answers for a route they are reaching for the first time while offline.
 *
 * Deliberately static and dependency-free: it has to render from the cache with
 * no network, so anything it needed to fetch would defeat the point.
 */
export default function OfflinePage() {
  return (
    <div className="page-container relative isolate flex min-h-[70svh] flex-col items-center justify-center py-20 text-center sm:py-28">
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-72 w-[min(36rem,100%)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/[0.07] blur-3xl"
        aria-hidden="true"
      />
      <div className="relative mb-8 grid size-20 place-items-center rounded-3xl bg-surface-2 text-fg-muted shadow-[var(--shadow-card)] ring-1 ring-inset ring-line">
        <WifiOff className="size-9" aria-hidden="true" />
        <span
          className="absolute -right-1 -top-1 size-3.5 rounded-full bg-warning ring-4 ring-canvas"
          aria-hidden="true"
        />
      </div>
      <h1 className="heading-display text-4xl text-fg sm:text-5xl">You are offline</h1>
      <p className="mx-auto mt-4 max-w-md leading-relaxed text-fg-muted">
        WatchList needs a connection to look anything up on TMDb. Your
        watchlist, episode ticks and ratings are all safe in this browser and
        will be here when you are back.
      </p>
      <Link
        href="/"
        prefetch={false}
        className="btn btn-primary btn-lg mt-9"
      >
        <RefreshCw className="size-[18px]" aria-hidden="true" />
        Try again
      </Link>
    </div>
  );
}
