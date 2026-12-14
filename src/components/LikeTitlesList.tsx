"use client";

import { catalogGenreSlug } from "@/lib/genre-catalog";
import Image from "next/image";
import Link from "@/i18n/Link";
import { StarIcon } from "@/components/icons";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { WatchlistButton } from "@/components/WatchlistButton";
import {
  likeHeading,
  likeIntroduction,
  likeNoun,
  type LikePageData,
  type LikeTitle,
} from "@/lib/like-titles";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { pluralForm, formatRating } from "@/i18n/format";
import { genreHref, likeHref, likePath, mediaHref } from "@/lib/routes";
import { getImageUrl, getImageUrlOrNull } from "@/lib/tmdb-image";
import type { MediaType } from "@/types/tmdb";

/**
 * The visible half of a "like this" page: the heading, the ranked list, the
 * links onward.
 *
 * A Client Component for a reason that has nothing to do with interactivity –
 * the page fetches nothing and the only thing on it that responds to a click
 * is the watchlist button. It is about what Next writes to disk. A Server
 * Component's payload is its whole rendered tree, every element and class name,
 * and a static export writes that payload into the HTML and again beside it;
 * as one, this page was 360 KB (counting the prefetch copies of the payload
 * that `scripts/postbuild.mjs` now deletes). A Client Component's payload is
 * its props – the twenty titles as data, a fifth of the size – and the same
 * page is about half that. With several hundred of these competing with the
 * title pages for GitHub Pages' 1 GB (`LIKE_PAGE_LIMITS`), that is the
 * difference between affording them and not.
 *
 * The links are built here from the same inlined lists the title pages use
 * (`routes.ts`), so the prerendered HTML and the hydrating browser agree.
 */
function LikeRow({
  mediaType,
  item,
  position,
}: {
  mediaType: MediaType;
  item: LikeTitle;
  position: number;
}) {
  const locale = useLocale();
  const t = useT();
  const href = mediaHref(mediaType, item.slug);
  // Looked up in the page's own language's list: each language writes its own
  // set of "like" pages, under the slugs of its own titles.
  const moreLikeIt = likeHref(mediaType, item.slug, locale);

  return (
    <li className="flex gap-3 py-6 sm:gap-6 sm:py-8">
      <span
        aria-hidden="true"
        className="tabular w-5 shrink-0 pt-0.5 text-right font-display text-2xl leading-none text-fg-subtle sm:w-10 sm:text-[2.75rem]"
      >
        {position}
      </span>
      <Link
        href={href}
        prefetch={false}
        tabIndex={-1}
        aria-hidden="true"
        className="group/poster relative aspect-2/3 w-20 shrink-0 self-start overflow-hidden rounded-xl bg-surface-2 shadow-[var(--shadow-card)] sm:w-24"
      >
        {/* 96px at its widest, so w154 still covers a 1.5x screen and w185 a
            2x one; the first few are above the fold. Named although the link
            is hidden from assistive technology: a crawler reads `alt` anyway,
            and Bing reports an empty one as missing. */}
        <Image
          src={getImageUrl(item.posterPath, "w185")}
          alt={`${t("Poster for", "Plakát:")} ${item.title}`}
          fill
          sizes="96px"
          className="object-cover transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover/poster:scale-[1.04]"
          loading={position <= 3 ? "eager" : "lazy"}
        />
        <span className="absolute inset-0 rounded-xl ring-1 ring-inset ring-white/[0.06]" />
      </Link>
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-semibold leading-snug text-fg sm:text-xl">
          <Link
            href={href}
            prefetch={false}
            className="rounded transition-colors hover:text-accent"
          >
            {item.title}
          </Link>
          {/* A real space, not a margin: the heading is read out as text, and
              "The Creator(2023)" is what a margin alone leaves in it. */}
          {item.year && (
            <>
              {" "}
              <span className="tabular font-normal text-fg-subtle">
                ({item.year})
              </span>
            </>
          )}
        </h2>
        <p className="mt-1.5 text-sm text-fg-muted">
          {item.voteCount > 0 && (
            <span className="font-semibold text-fg">
              <StarIcon
                className="mr-1 inline-block size-3.5 -translate-y-px fill-accent align-middle text-accent"
                aria-hidden="true"
              />
              <span className="tabular">{formatRating(item.voteAverage, locale)}</span>
              <span className="sr-only">{t(" out of 10", " z 10")}</span>
            </span>
          )}
          {item.voteCount > 0 && item.sharedGenres.length > 0 && " · "}
          {/* What it has in common with the page's title – the reason it is
              on the list. */}
          {item.sharedGenres.length > 0 && (
            <span className="text-fg-muted">
              {locale === "cs" ? (
                // TMDB's Czech genre names are a mix of adjectives ("akční") and
                // nouns ("komedie"), which no single word can lead into the way
                // "Also" does in English – so they are named as genres.
                <>
                  {pluralForm(item.sharedGenres.length, locale, {
                    en: ["Shared genre", "Shared genres"],
                    cs: ["Společný žánr", "Společné žánry", "Společné žánry"],
                  })}
                  : {item.sharedGenres.join(", ").toLowerCase()}
                </>
              ) : (
                <>Also {item.sharedGenres.join(", ").toLowerCase()}</>
              )}
            </span>
          )}
        </p>
        {item.overview && (
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-fg-muted sm:text-[0.9375rem]">
            {item.overview}
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <WatchlistButton
            variant="compact"
            className="size-9!"
            item={{
              id: item.id,
              title: item.title,
              poster_path: item.posterPath,
              backdrop_path: null,
              // The row prints the overview; the button only needs what a
              // watchlist entry stores, and the page pays for every byte twice.
              overview: "",
              release_date: item.releaseDate,
              vote_average: item.voteAverage,
              vote_count: item.voteCount,
              genre_ids: [],
              media_type: mediaType,
            }}
          />
          <Link
            href={href}
            prefetch={false}
            className="btn btn-secondary btn-sm"
          >
            {t("Where to watch", "Kde sledovat")}
          </Link>
          {moreLikeIt && (
            <Link
              href={moreLikeIt}
              prefetch={false}
              className="btn btn-ghost btn-sm max-w-full"
            >
              <span className="truncate">
                {likeHeading(mediaType, item.title, locale)}
              </span>
            </Link>
          )}
        </div>
      </div>
    </li>
  );
}

export function LikeTitlesList({ page }: { page: LikePageData }) {
  const locale = useLocale();
  const t = useT();
  const { mediaType } = page;
  const noun = likeNoun(mediaType, locale);
  const sectionHref = mediaType === "movie" ? "/movies" : "/tv-shows";
  const sectionLabel =
    mediaType === "movie" ? t("Movies", "Filmy") : t("TV Shows", "Seriály");
  const titleHref = mediaHref(mediaType, page.slug);
  const heading = likeHeading(mediaType, page.title, locale);
  const year = page.year ? ` (${page.year})` : "";
  // The title's own backdrop behind the heading, where it has one: w1280, as
  // the other banners – under two dark gradients, more would not show.
  const backdropUrl = getImageUrlOrNull(page.backdropPath, "w1280");

  const header = (
    <div className="max-w-3xl animate-fade-up">
      <Breadcrumbs
        className="mb-8"
        items={[
          { label: sectionLabel, href: sectionHref },
          { label: page.title, href: titleHref },
          { label: heading, href: likePath(mediaType, page.slug) },
        ]}
      />

      <p className="eyebrow mb-3">{t("Watch next", "Na co dál")}</p>
      <h1 className="heading-display text-[2.5rem] text-fg sm:text-5xl lg:text-6xl">
        {heading}
      </h1>
      {page.items.length > 0 ? (
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-fg-muted sm:mt-5 sm:text-lg">
          {likeIntroduction(page, locale)}
        </p>
      ) : (
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-fg-muted sm:mt-5 sm:text-lg">
          {locale === "cs" ? (
            <>
              TMDB zatím po {mediaType === "movie" ? "filmu" : "seriálu"}{" "}
              {page.title} nic nedoporučuje.
            </>
          ) : (
            <>TMDB has nothing to recommend after {page.title} yet.</>
          )}
        </p>
      )}

      {/* The title the list is about, and the way to its own page – which is
          where its streaming services, cast and trailer are. */}
      <Link
        href={titleHref}
        prefetch={false}
        className="glass group mt-7 inline-flex max-w-full items-center gap-4 rounded-2xl p-2.5 pr-5 transition-colors hover:border-line-strong hover:bg-canvas/85"
      >
        {/* Out of the link's name, which the text beside it already gives –
            but named for a crawler, as the rows' posters are. */}
        <span
          className="relative aspect-2/3 w-12 shrink-0 overflow-hidden rounded-lg bg-surface-2"
          aria-hidden="true"
        >
          <Image
            src={getImageUrl(page.posterPath, "w92")}
            alt={`${t("Poster for", "Plakát:")} ${page.title}`}
            fill
            sizes="48px"
            className="object-cover"
            loading="eager"
          />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-semibold text-fg">
            {page.title}
            {year}
          </span>
          <span className="mt-0.5 block text-sm text-fg-muted transition-colors group-hover:text-accent">
            {t(
              "Where to watch it, cast and trailer →",
              "Kde ho sledovat, obsazení a trailer →",
            )}
          </span>
        </span>
      </Link>
    </div>
  );

  return (
    <>
      {backdropUrl ? (
        <div className="relative -mt-16 overflow-hidden">
          <div className="grain absolute inset-0">
            <Image
              src={backdropUrl}
              alt={`${t("Background image for", "Obrázek na pozadí:")} ${page.title}`}
              fill
              className="animate-hero-zoom object-cover object-[center_25%]"
              preload
            />
            <div className="absolute inset-0 bg-linear-to-r from-canvas via-canvas/85 to-canvas/30" />
            <div className="absolute inset-x-0 bottom-0 h-3/4 bg-linear-to-t from-canvas via-canvas/70 to-canvas/0" />
            <div className="absolute inset-x-0 top-0 h-32 bg-linear-to-b from-canvas/70 to-canvas/0" />
          </div>
          <div className="page-container relative pb-10 pt-24 sm:pb-14 sm:pt-28">
            {header}
          </div>
        </div>
      ) : (
        <div className="page-container pb-10 pt-8 sm:pb-14 sm:pt-12">{header}</div>
      )}

      <div className="page-container pb-12 sm:pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start lg:gap-14 xl:grid-cols-[minmax(0,1fr)_21rem]">
          <ol className="-mt-6 divide-y divide-line sm:-mt-8">
            {page.items.map((item, index) => (
              <LikeRow
                key={item.id}
                mediaType={mediaType}
                item={item}
                position={index + 1}
              />
            ))}
          </ol>

          <div className="mt-10 space-y-4 lg:sticky lg:top-24 lg:mt-0">
            <section className="panel p-5 sm:p-6">
              <h2 className="mb-2.5 text-lg font-semibold text-fg">
                {t("Where this list comes from", "Odkud tento seznam pochází")}
              </h2>
              {locale === "cs" ? (
                <p className="text-sm leading-relaxed text-fg-muted">
                  Z TMDB: nejdřív to, na co se dívali lidé, kteří viděli{" "}
                  {page.title}, potom tituly se stejnými žánry a klíčovými slovy.
                  Nikdo neplatí za to, aby tu byl, a seznam se každý den sestavuje
                  znovu, takže se mění podle toho, co lidé sledují.
                </p>
              ) : (
                <p className="text-sm leading-relaxed text-fg-muted">
                  From TMDB: first what people who watched {page.title} went on to
                  watch, then titles that share its genres and keywords. Nobody is
                  paid to be on it, and it is rebuilt every day, so it changes as
                  people watch.
                </p>
              )}
            </section>

            {page.genres.length > 0 && (
              <section className="panel p-5 sm:p-6">
                <h2 className="mb-4 text-lg font-semibold text-fg">
                  {t("More of the same kind", "Další ve stejném duchu")}
                </h2>
                <ul className="flex flex-wrap gap-2">
                  {page.genres.map((genre) => (
                    <li key={genre.id}>
                      <Link
                        href={genreHref(mediaType, catalogGenreSlug(mediaType, genre))}
                        prefetch={false}
                        className="chip"
                      >
                        {locale === "cs"
                          ? `${noun}: ${genre.name.toLowerCase()}`
                          : `${genre.name} ${noun.toLowerCase()}`}
                      </Link>
                    </li>
                  ))}
                  <li>
                    <Link
                      href="/moods"
                      prefetch={false}
                      className="chip bg-transparent text-accent hover:bg-accent-soft hover:text-accent-strong"
                    >
                      {t("Browse by mood →", "Procházet podle nálady →")}
                    </Link>
                  </li>
                </ul>
              </section>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
