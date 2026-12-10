import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import Link from "@/i18n/Link";
import { RefreshCw, WifiOff } from "lucide-react";

/**
 * The Czech counterpart of `app/(en)/offline/page.tsx`. Kept a file of its own, like every
 * page in this tree: the components are shared and speak the page's language,
 * and what differs – the metadata, the odd heading – is written here in Czech.
 */

export const metadata: Metadata = pageMetadata({
  title: "Offline",
  description:
    "Jste offline. Váš seznam je uložený v tomto prohlížeči a pořád je tady.",
  noindex: true,
  locale: "cs",
});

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
      <h1 className="heading-display text-4xl text-fg sm:text-5xl">Jste offline</h1>
      <p className="mx-auto mt-4 max-w-md leading-relaxed text-fg-muted">
        WatchList potřebuje připojení, aby mohl cokoli dohledat na TMDb. Váš
        seznam, odškrtnuté epizody i hodnocení jsou v tomto prohlížeči v bezpečí
        a počkají, až se vrátíte.
      </p>
      <Link
        href="/"
        prefetch={false}
        className="btn btn-primary btn-lg mt-9"
      >
        <RefreshCw className="size-[18px]" aria-hidden="true" />
        Zkusit znovu
      </Link>
    </div>
  );
}
