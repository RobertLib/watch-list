"use client";

import Link from "@/i18n/Link";
import { Compass, House } from "lucide-react";
import { LegacyPathRedirect } from "@/components/LegacyPathRedirect";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { useEffect } from "react";

/**
 * The body of the 404 page, in whichever language the address is in.
 *
 * Rendered for every `notFound()` in either tree, and – through
 * `app/global-not-found.tsx` – for URLs that match no route. In the static
 * export that is `404.html`, which GitHub Pages serves for every path it has no
 * file for.
 *
 * The point of having one at all is the links: the default Next.js 404 is a bare
 * message on a white page with no way out, which for a crawler is a dead end and
 * for a visitor who mistyped a slug is worse than the page they wanted. A URL
 * from before the static export – `/movie/550-fight-club` and the like – gets
 * more than links: `LegacyPathRedirect` sends it on to the page it became.
 */
export function NotFoundContent() {
  const t = useT();
  const locale = useLocale();

  // The shared `404.html` is prerendered with the English title; a Czech
  // address gets the Czech one once the page knows which it is. Watched rather
  // than set once: Next commits the metadata's own `<title>` after hydration,
  // which would put the English one back.
  useEffect(() => {
    if (locale !== "cs") return;
    const czech = "Stránka nenalezena | WatchList";
    const apply = () => {
      if (document.title !== czech) document.title = czech;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    return () => observer.disconnect();
  }, [locale]);

  return (
    <div className="page-container relative isolate flex min-h-[70svh] flex-col items-center justify-center overflow-hidden py-16 text-center sm:py-24">
      <LegacyPathRedirect />
      <div
        className="pointer-events-none absolute left-1/2 top-[38%] -z-10 h-80 w-[min(44rem,120%)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/[0.09] blur-3xl"
        aria-hidden="true"
      />

      {/* The numeral is decoration – the heading below says it in words. */}
      <div
        className="flex animate-fade-up select-none items-center justify-center gap-2 font-display text-[7.5rem] leading-none sm:gap-4 sm:text-[11rem]"
        aria-hidden="true"
      >
        <span className="bg-linear-to-b from-fg to-fg/20 bg-clip-text text-transparent">4</span>
        <span className="grid size-[5.75rem] place-items-center rounded-full bg-accent-soft shadow-[var(--shadow-glow)] ring-1 ring-inset ring-accent/40 sm:size-[8.5rem]">
          <Compass className="size-11 text-accent sm:size-16" strokeWidth={1.5} />
        </span>
        <span className="bg-linear-to-b from-fg to-fg/20 bg-clip-text text-transparent">4</span>
      </div>

      <h1 className="heading-display mt-8 text-4xl text-fg sm:mt-10 sm:text-5xl">
        {t("This page does not exist", "Tato stránka neexistuje")}
      </h1>
      <p className="mx-auto mt-4 max-w-md leading-relaxed text-fg-muted">
        {t(
          "The link may be old, or the title may have been renamed on TMDb. Nothing in your watchlist is affected.",
          "Odkaz může být starý, nebo byl titul na TMDb přejmenován. Na vašem seznamu se nic nezměnilo.",
        )}
      </p>

      <div className="mt-9 flex w-full flex-col justify-center gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap">
        <Link
          href="/"
          prefetch={false}
          className="btn btn-primary btn-lg"
        >
          <House className="size-[18px]" aria-hidden="true" />
          {t("Go to the home page", "Přejít na úvodní stránku")}
        </Link>
        <Link
          href="/movies"
          prefetch={false}
          className="btn btn-secondary btn-lg"
        >
          {t("Browse movies", "Procházet filmy")}
        </Link>
        <Link
          href="/tv-shows"
          prefetch={false}
          className="btn btn-secondary btn-lg"
        >
          {t("Browse TV shows", "Procházet seriály")}
        </Link>
      </div>

      <p className="mt-10 text-sm text-fg-subtle">
        {t("Looking for something specific?", "Hledáte něco konkrétního?")}{" "}
        <Link
          href="/search"
          prefetch={false}
          className="link rounded font-medium"
        >
          {t("Search WatchList", "Prohledejte WatchList")}
        </Link>
        {t(" or pick a ", " nebo si vyberte ")}
        <Link
          href="/genres"
          prefetch={false}
          className="link rounded font-medium"
        >
          {t("genre", "žánr")}
        </Link>
        .
      </p>
    </div>
  );
}
