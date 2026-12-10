"use client";

import { Suspense, useEffect } from "react";
import Image from "next/image";
import Link from "@/i18n/Link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Bookmark, Info, Link2, ListChecks } from "lucide-react";
import { MediaGrid } from "@/components/MediaGrid";
import { LoadingSection } from "@/components/LoadingSpinner";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { SaveSharedListButton } from "@/components/SaveSharedListButton";
import { CompareWithMineButton } from "@/components/CompareWithMineButton";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useSettingsKey } from "@/hooks/useSettings";
import { getSharedListResolution } from "@/lib/shared-list-data";
import { getImageUrl } from "@/lib/tmdb-image";
import { cn } from "@/lib/utils";
import type { MediaItem } from "@/types/tmdb";
import {
  decodeSharedList,
  sanitizeSharedListTitle,
  MAX_SHARED_LIST_ITEMS,
} from "@/lib/shared-list";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatCount, formatNumber, type PluralForms } from "@/i18n/format";

const TITLES: PluralForms = {
  en: ["title", "titles"],
  cs: ["titul", "tituly", "titulů"],
};
// "u 1 titulu", "u 5 titulů" – the genitive after "u".
const TITLES_GENITIVE: PluralForms = {
  en: ["title", "titles"],
  cs: ["titulu", "titulů", "titulů"],
};
const LOADED_TITLES: PluralForms = {
  en: ["loaded title", "loaded titles"],
  cs: ["načtený titul", "načtené tituly", "načtených titulů"],
};

/**
 * Somebody else's list, carried entirely by the link.
 *
 * The ids are in `?items=` and the name in `?t=` – nothing about the list is
 * stored anywhere, which is what lets one exist without an account.
 */
export function SharedListContent() {
  const t = useT();
  return (
    // A heading even before the link is read: the HTML is built without its
    // query string, so this fallback is all a crawler ever finds here.
    <Suspense
      fallback={
        <div className="page-container pt-10 sm:pt-14">
          <h1 className="sr-only">
            {t("A shared watchlist", "Sdílený seznam ke zhlédnutí")}
          </h1>
        </div>
      }
    >
      <SharedList />
    </Suspense>
  );
}

function SharedList() {
  const searchParams = useSearchParams();
  const settingsKey = useSettingsKey();
  const locale = useLocale();
  const t = useT();
  const refs = decodeSharedList(searchParams.get("items") ?? "");
  const title = sanitizeSharedListTitle(searchParams.get("t") ?? "");

  const fallbackTitle = t("A shared watchlist", "Sdílený seznam ke zhlédnutí");
  useDocumentTitle(title || fallbackTitle);

  const {
    data: resolution,
    isLoading,
    error,
    reload,
  } = useAsyncData(
    // Background reads, released when the list is left or its link changes.
    async (signal) => getSharedListResolution(refs, signal),
    [searchParams.get("items"), settingsKey],
  );

  const failedCount = resolution?.failedRefs.length ?? 0;
  useEffect(() => {
    if (!error && failedCount === 0) return;
    window.addEventListener("online", reload);
    return () => window.removeEventListener("online", reload);
  }, [error, failedCount, reload]);

  if (refs.length === 0) {
    return (
      <div className="page-container flex animate-fade-up flex-col items-center py-20 text-center sm:py-28">
        <div className="mb-7 grid size-16 place-items-center rounded-2xl bg-surface-2 text-fg-subtle ring-1 ring-inset ring-line">
          <ListChecks className="size-7" aria-hidden="true" />
        </div>
        <h1 className="heading-display text-4xl text-fg sm:text-5xl">
          {t("This list is empty", "Tento seznam je prázdný")}
        </h1>
        <p className="mt-4 max-w-md leading-relaxed text-fg-muted">
          {t(
            "The link does not carry any titles. It may have been cut short on its way here – ask for it again, or start your own list.",
            "Odkaz neobsahuje žádné tituly. Možná se cestou zkrátil – požádejte o něj znovu, nebo si založte vlastní seznam.",
          )}
        </p>
        <Link href="/" prefetch={false} className="btn btn-primary mt-8">
          {t("Discover Content", "Procházet filmy a seriály")}
          <ArrowRight className="size-[18px]" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  // Checked before the skeleton: a failed load leaves `resolution` null and
  // `isLoading` false, which the skeleton branch below would otherwise show
  // for the rest of the visit.
  if (error) {
    return (
      <LoadFailureNotice
        title={t("Could not load this list", "Seznam se nepodařilo načíst")}
        description={t(
          "TMDB did not answer. The link is fine – check your connection and try again.",
          "TMDB neodpovídá. Odkaz je v pořádku – zkontrolujte připojení a zkuste to znovu.",
        )}
        onRetry={reload}
      />
    );
  }

  if (isLoading || !resolution) {
    return (
      <div className="page-container pb-16 pt-10 sm:pt-14">
        <div className="mb-12 sm:mb-14" aria-hidden="true">
          <div className="skeleton h-3 w-28 rounded-full" />
          <div className="skeleton mt-4 h-12 w-80 max-w-full rounded-2xl sm:h-16" />
          <div className="skeleton mt-5 h-4 w-24 rounded-full" />
          <div className="skeleton mt-8 h-[3.25rem] w-64 max-w-full rounded-full" />
        </div>
        <LoadingSection count={12} />
      </div>
    );
  }

  const listItems = resolution.items;

  return (
    <div className="page-container pb-16 pt-10 sm:pb-20 sm:pt-14">
      <header className="mb-12 flex items-center justify-between gap-12 sm:mb-14">
        <div className="min-w-0 max-w-3xl animate-fade-up">
          <p className="eyebrow mb-4 flex items-center gap-2">
            <Link2 className="size-4" aria-hidden="true" />
            {t("Shared list", "Sdílený seznam")}
          </p>
          <h1 className="heading-display break-words text-5xl text-fg sm:text-6xl lg:text-7xl">
            {title || fallbackTitle}
          </h1>
          {locale === "cs" ? (
            <p className="mt-4 text-lg text-fg-muted tabular">
              {formatCount(listItems.length, locale, TITLES)}
              {listItems.length < refs.length &&
                ` · ${formatNumber(refs.length - listItems.length, locale)} se nepodařilo načíst`}
            </p>
          ) : (
            <p className="mt-4 text-lg text-fg-muted tabular">
              {listItems.length} title{listItems.length === 1 ? "" : "s"}
              {listItems.length < refs.length &&
                ` · ${refs.length - listItems.length} could not be loaded`}
            </p>
          )}

          {/* One call to action – keep the whole list – with the comparison as
              the quieter second thought under it. */}
          <div className="mt-8 flex flex-col items-start gap-4">
            <SaveSharedListButton items={listItems} />
            <CompareWithMineButton items={refs} />
          </div>
        </div>

        <PosterFan items={listItems} />
      </header>

      {failedCount > 0 && (
        <div className="panel mb-12">
          <LoadFailureNotice
            compact
            title={t(
              "Some title details could not be loaded",
              "Podrobnosti některých titulů se nepodařilo načíst",
            )}
            description={t(
              `Details for ${failedCount} title${failedCount === 1 ? "" : "s"} could not be loaded. Saving this list includes only its ${listItems.length} loaded title${listItems.length === 1 ? "" : "s"}. Try again to load the missing titles.`,
              `U ${formatCount(failedCount, locale, TITLES_GENITIVE)} se podrobnosti nepodařilo načíst. Uložit si teď můžete jen ${formatCount(listItems.length, locale, LOADED_TITLES)}. Chybějící tituly zkuste načíst znovu.`,
            )}
            onRetry={reload}
          />
        </div>
      )}

      <MediaGrid items={listItems} />

      {refs.length >= MAX_SHARED_LIST_ITEMS && (
        <p className="mt-10 flex items-start gap-2.5 text-sm text-fg-subtle">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {locale === "cs" ? (
            `Sdílený seznam unese nejvýš ${formatCount(MAX_SHARED_LIST_ITEMS, locale, TITLES)}, takže tento může být kratší než původní.`
          ) : (
            <>
              Shared lists carry at most {MAX_SHARED_LIST_ITEMS} titles, so this one
              may be shorter than the original.
            </>
          )}
        </p>
      )}

      <section className="panel relative mt-16 overflow-hidden p-7 sm:mt-20 sm:p-10">
        {/* A soft marigold light in the corner, behind the text. */}
        <div
          className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-accent/10 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative">
          <div className="mb-6 grid size-11 place-items-center rounded-xl bg-accent-soft text-accent">
            <Bookmark className="size-5" aria-hidden="true" />
          </div>
          <h2 className="section-title mb-3">
            {t("Build your own", "Založte si vlastní")}
          </h2>
          <p className="max-w-2xl leading-relaxed text-fg-muted">
            {t(
              "WatchList tracks what you want to watch and where it is streaming, with no account and no sign-up. Save any title with the bookmark icon, and share your own list with a link exactly like this one.",
              "WatchList si pamatuje, co chcete vidět a kde se to streamuje – bez účtu a bez registrace. Kterýkoli titul si uložíte ikonou záložky a svůj seznam pak můžete sdílet odkazem, přesně jako je tento.",
            )}
          </p>
          <Link href="/" prefetch={false} className="btn btn-secondary mt-7">
            {t("Start browsing", "Začít objevovat")}
            <ArrowRight className="size-[18px]" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}

/**
 * The first few posters, fanned out beside the heading on a wide screen – what
 * the list is, before a word of it is read. Decoration only: the same titles
 * are in the grid below, with their names.
 */
function PosterFan({ items }: { items: MediaItem[] }) {
  const posters = items.filter((item) => item.poster_path).slice(0, 3);
  if (posters.length === 0) return null;

  // The list's first title in front, the next two behind it either side.
  const placed =
    posters.length === 3
      ? [
          { item: posters[1], className: "left-0 top-6 -rotate-[9deg] opacity-80" },
          { item: posters[2], className: "right-0 top-6 rotate-[9deg] opacity-80" },
          { item: posters[0], className: "left-1/2 top-0 -translate-x-1/2 shadow-[var(--shadow-pop)]" },
        ]
      : posters.length === 2
        ? [
            { item: posters[1], className: "right-6 top-6 rotate-[7deg] opacity-80" },
            { item: posters[0], className: "left-6 top-0 -rotate-[4deg] shadow-[var(--shadow-pop)]" },
          ]
        : [
            { item: posters[0], className: "left-1/2 top-2 -translate-x-1/2 -rotate-[3deg] shadow-[var(--shadow-pop)]" },
          ];

  return (
    <div
      className="relative hidden h-[19rem] w-[22rem] shrink-0 animate-fade-in lg:block"
      aria-hidden="true"
    >
      <div className="absolute inset-10 rounded-full bg-accent/10 blur-3xl" />
      {placed.map(({ item, className }) => (
        <div
          key={`${item.media_type}-${item.id}`}
          className={cn(
            "absolute aspect-[2/3] w-44 overflow-hidden rounded-xl bg-surface-2 ring-1 ring-inset ring-white/10",
            className,
          )}
        >
          <Image
            src={getImageUrl(item.poster_path, "w342")}
            alt=""
            fill
            className="object-cover"
            sizes="176px"
          />
        </div>
      ))}
    </div>
  );
}
