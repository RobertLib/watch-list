"use client";

import Image from "next/image";
import Link from "@/i18n/Link";
import { ArrowRight, Clapperboard, Link2, Link2Off, SearchX, Tv } from "lucide-react";
import { MediaGrid } from "@/components/MediaGrid";
import { LoadingSection } from "@/components/LoadingSpinner";
import { LoadFailureNotice } from "@/components/LoadFailureNotice";
import { DetailPageWatchlistButton } from "@/components/DetailPageWatchlistButton";
import { useAsyncData } from "@/hooks/useAsyncData";
import { resolveTitleLink } from "@/lib/title-link-data";
import { READABLE_SOURCES, type TitleLink } from "@/lib/title-links";
import { getImageUrl } from "@/lib/tmdb-image";
import { mediaHref } from "@/lib/routes";
import { createSlug } from "@/lib/utils";
import { releaseYear } from "@/lib/dates";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { formatList } from "@/i18n/format";
import type { MediaItem } from "@/types/tmdb";

type IdLink = Extract<TitleLink, { kind: "title" | "external" | "wikipedia" }>;

export function isIdLink(link: TitleLink | null): link is IdLink {
  return link?.kind === "title" || link?.kind === "external" || link?.kind === "wikipedia";
}

/**
 * The search page for a pasted or shared link that names its title by an id
 * (`title-links.ts`): the title it leads to, ready to save – the point of
 * sharing a link here from IMDb's app is to put the film on the list.
 */
export function LinkedTitle({ link }: { link: IdLink }) {
  const t = useT();
  const { data, isLoading, error, reload } = useAsyncData(
    () => resolveTitleLink(link),
    [JSON.stringify(link)],
  );

  if (isLoading) {
    return (
      <div className="page-container pb-8 pt-10 sm:pt-14">
        <LinkHeading source={link.source} />
        <LoadingSection count={1} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-container pb-8 pt-10 sm:pt-14">
        <LinkHeading source={link.source} />
        <LoadFailureNotice
          title={t("Could not look up the link", "Odkaz se nepodařilo dohledat")}
          description={t(
            "TMDB did not answer. Check your connection and try again.",
            "TMDB neodpovídá. Zkontrolujte připojení a zkuste to znovu.",
          )}
          onRetry={reload}
          compact
        />
      </div>
    );
  }

  const titles = data ?? [];
  if (titles.length === 0) {
    return (
      <div className="page-container flex flex-col items-center pb-8 pt-16 text-center sm:pt-24">
        <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-surface-2 text-fg-subtle">
          <SearchX className="size-6" aria-hidden="true" />
        </div>
        <h1 className="heading-display max-w-3xl text-4xl text-fg sm:text-5xl">
          {t("TMDB doesn't know this title", "Tento titul TMDB nezná")}
        </h1>
        <p className="mx-auto mt-4 max-w-md leading-relaxed text-fg-muted">
          {t(
            `The ${link.source} link leads to nothing TMDB lists as a film or a series. Try searching for it by name.`,
            `Odkaz (${link.source}) nevede na nic, co TMDB vede jako film nebo seriál. Zkuste ho vyhledat podle názvu.`,
          )}
        </p>
      </div>
    );
  }

  if (titles.length > 1) {
    return (
      <div className="page-container pb-8 pt-10 sm:pt-14">
        <LinkHeading source={link.source} />
        <MediaGrid items={titles} />
      </div>
    );
  }

  return (
    <div className="page-container pb-8 pt-10 sm:pt-14">
      <LinkHeading source={link.source} />
      <FoundTitle title={titles[0]} />
    </div>
  );
}

function LinkHeading({ source }: { source: string }) {
  const t = useT();
  return (
    <p className="eyebrow mb-6 flex items-center gap-2 sm:mb-8">
      <Link2 className="size-3.5" aria-hidden="true" />
      {t(`From a ${source} link`, `Z odkazu · ${source}`)}
    </p>
  );
}

/** The one title a link led to: poster, what it is, and the button to save it. */
function FoundTitle({ title }: { title: MediaItem }) {
  const locale = useLocale();
  const t = useT();
  const href = mediaHref(title.media_type, createSlug(title.title, title.id));
  const year = releaseYear(title.release_date);

  return (
    <article className="panel flex flex-col gap-6 p-5 sm:flex-row sm:p-6">
      <Link
        href={href}
        prefetch={false}
        className="relative aspect-2/3 w-36 shrink-0 overflow-hidden rounded-xl bg-surface-2 shadow-[var(--shadow-card)] sm:w-44"
      >
        {title.poster_path ? (
          <Image
            src={getImageUrl(title.poster_path, "w342")}
            alt={title.title}
            fill
            className="object-cover"
          />
        ) : (
          <span className="grid h-full place-items-center text-fg-subtle">
            {title.media_type === "tv" ? (
              <Tv className="size-8" aria-hidden="true" />
            ) : (
              <Clapperboard className="size-8" aria-hidden="true" />
            )}
          </span>
        )}
      </Link>
      <div className="min-w-0">
        <p className="eyebrow mb-2">
          {title.media_type === "tv" ? t("TV show", "Seriál") : t("Movie", "Film")}
          {year ? ` · ${year}` : ""}
        </p>
        <h1 className="heading-display text-4xl text-fg sm:text-5xl">{title.title}</h1>
        {title.overview && (
          <p className="mt-4 line-clamp-4 max-w-2xl leading-relaxed text-fg-muted">{title.overview}</p>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-3 *:mt-0">
          <DetailPageWatchlistButton
            id={title.id}
            title={title.title}
            posterPath={title.poster_path}
            releaseDate={title.release_date}
            voteAverage={title.vote_average}
            mediaType={title.media_type}
          />
          <Link href={href} prefetch={false} className="btn btn-secondary">
            {locale === "cs"
              ? title.media_type === "tv"
                ? "Otevřít stránku seriálu"
                : "Otevřít stránku filmu"
              : title.media_type === "tv"
                ? "Open the show's page"
                : "Open the film's page"}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

/**
 * The search page for a link that does not name its title in a way anyone but
 * its own service can read – Netflix's numbers, a short link – or a link from
 * somewhere this site does not know.
 */
export function UnreadableLink({ link }: { link: Extract<TitleLink, { kind: "unreadable" | "unknown" }> }) {
  const locale = useLocale();
  const t = useT();
  const sources = formatList([...READABLE_SOURCES], locale);

  return (
    <div className="page-container flex flex-col items-center pb-8 pt-16 text-center sm:pt-24">
      <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-surface-2 text-fg-subtle">
        <Link2Off className="size-6" aria-hidden="true" />
      </div>
      <h1 className="heading-display max-w-3xl text-4xl text-fg sm:text-5xl">
        {t("This link doesn't say which title it is", "Z tohoto odkazu titul nepoznáme")}
      </h1>
      <p className="mx-auto mt-4 max-w-lg leading-relaxed text-fg-muted">
        {link.kind === "unreadable"
          ? t(
              `A ${link.source} link like this one carries only a number that ${link.source} alone can read. Search for the title by name instead.`,
              `Odkaz (${link.source}) neříká, o jaký film nebo seriál jde: nese jen číslo, se kterým umí pracovat jen ${link.source}. Vyhledejte titul raději podle názvu.`,
            )
          : t(
              `Links from ${link.host} aren't ones we can read yet. Search for the title by name instead.`,
              `Odkazy z ${link.host} zatím přečíst neumíme. Vyhledejte titul raději podle názvu.`,
            )}
      </p>
      <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-fg-subtle">
        {t(`Links that work: ${sources}.`, `Poradíme si s odkazy z: ${sources}.`)}
      </p>
    </div>
  );
}

/**
 * Under the search for the words that came with such a link
 * (`wordsBesideLink`): the link itself still said nothing, and the page says
 * so, so a wrong match reads as a guess from the words and not from the link.
 */
export function UnreadableLinkNote({ link }: { link: Extract<TitleLink, { kind: "unreadable" | "unknown" }> }) {
  const t = useT();
  return (
    <p className="mt-3 flex items-center gap-2 text-sm text-fg-subtle">
      <Link2Off className="size-3.5 shrink-0" aria-hidden="true" />
      {link.kind === "unreadable"
        ? t(
            `The ${link.source} link carries only a number ${link.source} alone can read, so this searches the words that came with it.`,
            `Odkaz (${link.source}) nese jen číslo, se kterým umí pracovat jen ${link.source}. Hledáme proto podle slov, která přišla s ním.`,
          )
        : t(
            `Links from ${link.host} aren't ones we can read yet, so this searches the words that came with it.`,
            `Odkazy z ${link.host} zatím přečíst neumíme. Hledáme proto podle slov, která přišla s odkazem.`,
          )}
    </p>
  );
}
